use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use bytes::Bytes;
use futures_util::Stream;
use sqlx::PgPool;
use tokio::fs::{self, File};
use tokio::io::{AsyncReadExt, AsyncWriteExt, BufWriter};

use crate::pipeline::{BlobStream, read_range, write_file};
use crate::secret::unix_now;
use crate::transfers::TransferGuard;

use crate::error::{Error, Result};
use crate::secret::random_token;

const WRITE_BUFFER: usize = 256 * 1024;
const HASH_LENGTH: usize = 64;

#[derive(Clone, Debug)]
pub struct Blobs {
    blobs: PathBuf,
    staging: PathBuf,
    registry: Option<PgPool>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StoredBlob {
    pub hash: String,
    pub size: i64,
}

struct Staged {
    path: PathBuf,
    is_kept: bool,
}

impl Drop for Staged {
    fn drop(&mut self) {
        if !self.is_kept
            && let Err(error) = std::fs::remove_file(&self.path)
            && error.kind() != ErrorKind::NotFound
        {
            tracing::warn!(path = %self.path.display(), %error, "could not remove a staged upload");
        }
    }
}

impl Blobs {
    pub fn open(root: &Path) -> Result<Self> {
        let blobs = root.join("blobs");
        let staging = root.join("staging");
        std::fs::create_dir_all(&blobs)?;
        std::fs::create_dir_all(&staging)?;
        Ok(Self {
            blobs,
            staging,
            registry: None,
        })
    }

    pub(crate) fn with_registry(self, registry: PgPool) -> Self {
        Self {
            registry: Some(registry),
            ..self
        }
    }

    pub async fn store<S, E>(&self, chunks: S, limit: Option<i64>) -> Result<StoredBlob>
    where
        S: Stream<Item = std::result::Result<Bytes, E>>,
        E: Into<Box<dyn std::error::Error + Send + Sync>>,
    {
        let mut staged = self.stage();
        let written = write_file(staged.path.clone(), chunks, limit, true).await?;
        let hash = written.hash.ok_or(Error::WorkerStopped)?;

        self.adopt(&mut staged, hash, written.size).await
    }

    pub async fn read(&self, hash: &str, start: u64, length: u64) -> Result<BlobStream> {
        self.read_with(hash, start, length, None).await
    }

    pub async fn read_with(
        &self,
        hash: &str,
        start: u64,
        length: u64,
        transfer: Option<TransferGuard>,
    ) -> Result<BlobStream> {
        let file = self.open_blob(hash).await?.into_std().await;

        Ok(read_range(file, start, length, transfer))
    }

    pub async fn join(&self, parts: &[PathBuf], limit: Option<i64>) -> Result<StoredBlob> {
        let mut staged = self.stage();
        let mut file = BufWriter::with_capacity(WRITE_BUFFER, File::create(&staged.path).await?);
        let mut hasher = blake3::Hasher::new();
        let mut size = 0_i64;
        let mut buffer = vec![0; WRITE_BUFFER];

        for part in parts {
            let mut source = File::open(part).await?;
            loop {
                let read = source.read(&mut buffer).await?;
                if read == 0 {
                    break;
                }
                size += i64::try_from(read).unwrap_or(i64::MAX);
                if limit.is_some_and(|limit| size > limit) {
                    return Err(Error::QuotaExceeded);
                }
                hasher.update(&buffer[..read]);
                file.write_all(&buffer[..read]).await?;
            }
        }
        file.flush().await?;
        file.get_ref().sync_data().await?;
        drop(file);

        self.adopt(&mut staged, hasher.finalize().to_hex().to_string(), size)
            .await
    }

    pub async fn open_blob(&self, hash: &str) -> Result<File> {
        match File::open(self.path(hash)?).await {
            Ok(file) => Ok(file),
            Err(error) if error.kind() == ErrorKind::NotFound => Err(Error::NotFound),
            Err(error) => Err(error.into()),
        }
    }

    pub async fn remove(&self, hash: &str) -> Result<()> {
        match fs::remove_file(self.path(hash)?).await {
            Err(error) if error.kind() != ErrorKind::NotFound => Err(error.into()),
            _ => Ok(()),
        }
    }

    pub fn path(&self, hash: &str) -> Result<PathBuf> {
        if hash.len() != HASH_LENGTH || !hash.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            return Err(Error::invalid("blob", "not a content hash"));
        }
        Ok(self.blobs.join(&hash[..2]).join(&hash[2..4]).join(hash))
    }

    fn stage(&self) -> Staged {
        Staged {
            path: self.staging.join(random_token(24)),
            is_kept: false,
        }
    }

    async fn adopt(&self, staged: &mut Staged, hash: String, size: i64) -> Result<StoredBlob> {
        let target = self.path(&hash)?;
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).await?;
        }
        match &self.registry {
            Some(registry) => register_and_rename(registry, &hash, &staged.path, &target).await?,
            None => fs::rename(&staged.path, &target).await?,
        }
        staged.is_kept = true;
        Ok(StoredBlob { hash, size })
    }
}

pub(crate) const LOCK_BLOB: &str = "SELECT pg_advisory_xact_lock(1, hashtext($1))::text";

async fn register_and_rename(registry: &PgPool, hash: &str, from: &Path, to: &Path) -> Result<()> {
    let mut tx = registry.begin().await?;
    sqlx::query(LOCK_BLOB)
        .bind(hash)
        .fetch_one(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO dead_blobs (blob, dead_since) VALUES ($1, $2) \
         ON CONFLICT (blob) DO UPDATE SET dead_since = excluded.dead_since",
    )
    .bind(hash)
    .bind(unix_now())
    .execute(&mut *tx)
    .await?;
    fs::rename(from, to).await?;
    tx.commit().await?;
    Ok(())
}
