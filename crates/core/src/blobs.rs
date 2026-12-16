use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};

use bytes::Bytes;
use futures_util::Stream;
use sqlx::PgPool;
use tokio::fs::{self, File};

use crate::pipeline::{BlobStream, Tap, read_range, write_file};
use crate::secret::unix_now;
use crate::transfers::TransferGuard;

use crate::error::{Error, Result};
use crate::secret::random_token;

const JOIN_BUFFER: usize = 1024 * 1024;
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
        self.store_tapped(chunks, limit, None::<()>)
            .await
            .map(|(stored, _)| stored)
    }

    pub async fn store_tapped<S, E, T>(
        &self,
        chunks: S,
        limit: Option<i64>,
        tap: Option<T>,
    ) -> Result<(StoredBlob, Option<T>)>
    where
        S: Stream<Item = std::result::Result<Bytes, E>>,
        E: Into<Box<dyn std::error::Error + Send + Sync>>,
        T: Tap,
    {
        let mut staged = self.stage();
        let (written, tap) = write_file(staged.path.clone(), chunks, limit, true, tap).await?;
        let hash = written.hash.ok_or(Error::WorkerStopped)?;
        let stored = self.adopt(&mut staged, hash, written.size).await?;

        Ok((stored, tap))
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
        let (path, parts) = (staged.path.clone(), parts.to_vec());
        let (hash, size) = tokio::task::spawn_blocking(move || assemble(&path, &parts, limit))
            .await
            .map_err(|_| Error::WorkerStopped)??;

        self.adopt(&mut staged, hash, size).await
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

fn assemble(path: &Path, parts: &[PathBuf], limit: Option<i64>) -> Result<(String, i64)> {
    let mut file = std::fs::File::create(path)?;
    let mut hasher = blake3::Hasher::new();
    let mut size = 0_i64;
    let mut buffer = vec![0_u8; JOIN_BUFFER];
    for part in parts {
        let mut source = std::fs::File::open(part)?;
        loop {
            let read = source.read(&mut buffer)?;
            if read == 0 {
                break;
            }
            size += i64::try_from(read).unwrap_or(i64::MAX);
            if limit.is_some_and(|limit| size > limit) {
                return Err(Error::QuotaExceeded);
            }
            hasher.update(&buffer[..read]);
            file.write_all(&buffer[..read])?;
        }
    }
    file.sync_data()?;

    Ok((hasher.finalize().to_hex().to_string(), size))
}
