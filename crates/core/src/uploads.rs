use std::cmp::Ordering;
use std::collections::HashMap;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, SystemTime};

use bytes::Bytes;
use futures_util::Stream;
use tokio::fs;

use crate::blobs::{Blobs, StoredBlob};
use crate::pipeline::write_file;
use crate::secret::random_token;
use crate::{Error, Result};

const MAX_NAME_LENGTH: usize = 128;
const STALE_AFTER: Duration = Duration::from_secs(24 * 60 * 60);
const TEMP_PREFIX: &str = ".part-";
const MAX_OPEN_UPLOADS: usize = 64;
const MAX_CHUNKS: usize = 10_000;
const FRESH_FOLDER: Duration = Duration::from_secs(2);

type Sizes = HashMap<PathBuf, (SystemTime, i64)>;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Chunk {
    pub name: String,
    pub size: i64,
}

#[derive(Clone)]
pub struct Uploads {
    root: PathBuf,
    blobs: Arc<Blobs>,
    sizes: Arc<Mutex<Sizes>>,
}

fn validate(field: &'static str, name: &str) -> Result<()> {
    let is_valid = (1..=MAX_NAME_LENGTH).contains(&name.len())
        && name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-');
    if is_valid {
        Ok(())
    } else {
        Err(Error::invalid(
            field,
            "use 1 to 128 letters, digits, dashes or underscores",
        ))
    }
}

fn compare_chunks(left: &Chunk, right: &Chunk) -> Ordering {
    let key = |name: &str| {
        (
            name.trim_start_matches('0').len(),
            name.trim_start_matches('0').to_owned(),
        )
    };
    key(&left.name)
        .cmp(&key(&right.name))
        .then_with(|| left.name.cmp(&right.name))
}

fn sorted(mut chunks: Vec<Chunk>) -> Vec<Chunk> {
    let is_numeric = chunks
        .iter()
        .all(|chunk| chunk.name.bytes().all(|byte| byte.is_ascii_digit()));
    if is_numeric {
        chunks.sort_by(compare_chunks);
    } else {
        chunks.sort_by(|left, right| left.name.cmp(&right.name));
    }
    chunks
}

fn not_found(error: std::io::Error) -> Error {
    if error.kind() == ErrorKind::NotFound {
        Error::NotFound
    } else {
        Error::Io(error)
    }
}

impl Uploads {
    pub(crate) fn open(root: PathBuf, blobs: Arc<Blobs>) -> Result<Self> {
        std::fs::create_dir_all(&root)?;
        Ok(Self {
            root,
            blobs,
            sizes: Arc::default(),
        })
    }

    fn folder(&self, user_id: i64, upload: &str) -> Result<PathBuf> {
        validate("upload", upload)?;
        Ok(self.root.join(user_id.to_string()).join(upload))
    }

    pub async fn begin(&self, user_id: i64, upload: &str) -> Result<()> {
        let folder = self.folder(user_id, upload)?;
        if let Some(parent) = folder.parent() {
            fs::create_dir_all(parent).await?;
            if count_dirs(parent).await? >= MAX_OPEN_UPLOADS {
                return Err(Error::QuotaExceeded);
            }
        }
        match fs::create_dir(&folder).await {
            Err(error) if error.kind() == ErrorKind::AlreadyExists => {
                Err(Error::AlreadyExists(upload.to_owned()))
            }
            other => Ok(other?),
        }
    }

    pub async fn put_chunk<S, E>(
        &self,
        user_id: i64,
        upload: &str,
        chunk: &str,
        body: S,
        limit: Option<i64>,
    ) -> Result<()>
    where
        S: Stream<Item = std::result::Result<Bytes, E>> + Send,
        E: Into<Box<dyn std::error::Error + Send + Sync>>,
    {
        validate("chunk", chunk)?;
        let folder = self.folder(user_id, upload)?;
        let siblings = self.chunks(user_id, upload).await?;
        if siblings.len() >= MAX_CHUNKS && !siblings.iter().any(|existing| existing.name == chunk) {
            return Err(Error::QuotaExceeded);
        }
        let own: i64 = siblings
            .iter()
            .filter(|existing| existing.name != chunk)
            .map(|existing| existing.size)
            .sum();
        let elsewhere = self.open_bytes(user_id, upload).await?;
        let room = limit.map(|limit| limit - own - elsewhere);
        let temporary = folder.join(format!("{TEMP_PREFIX}{}", random_token(16)));
        let written = write_stream(&temporary, body, room).await;
        if let Err(error) = written {
            discard(&temporary).await;
            return Err(error);
        }
        if let Err(error) = fs::rename(&temporary, folder.join(chunk)).await {
            discard(&temporary).await;
            return Err(not_found(error));
        }
        Ok(())
    }

    async fn open_bytes(&self, user_id: i64, except: &str) -> Result<i64> {
        let user = self.root.join(user_id.to_string());
        let mut uploads = fs::read_dir(&user).await.map_err(not_found)?;
        let mut total = 0_i64;
        while let Some(upload) = uploads.next_entry().await? {
            if upload.file_name() == except || !upload.metadata().await?.is_dir() {
                continue;
            }
            total = total.saturating_add(self.folder_total(&upload.path()).await?);
        }
        Ok(total)
    }

    async fn folder_total(&self, folder: &Path) -> Result<i64> {
        let modified = fs::metadata(folder).await?.modified()?;
        let is_settled = modified.elapsed().is_ok_and(|age| age > FRESH_FOLDER);
        let cached = self
            .sizes
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .get(folder)
            .copied();
        if let Some((_, total)) = cached.filter(|(at, _)| is_settled && *at == modified) {
            return Ok(total);
        }
        let mut total = 0_i64;
        let mut entries = fs::read_dir(folder).await?;
        while let Some(entry) = entries.next_entry().await? {
            let metadata = entry.metadata().await?;
            if metadata.is_file() {
                total = total.saturating_add(i64::try_from(metadata.len()).unwrap_or(i64::MAX));
            }
        }
        self.sizes
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .insert(folder.to_path_buf(), (modified, total));
        Ok(total)
    }

    pub async fn chunks(&self, user_id: i64, upload: &str) -> Result<Vec<Chunk>> {
        let folder = self.folder(user_id, upload)?;
        let mut entries = fs::read_dir(&folder).await.map_err(not_found)?;
        let mut chunks = Vec::new();
        while let Some(entry) = entries.next_entry().await? {
            let Ok(name) = entry.file_name().into_string() else {
                continue;
            };
            let metadata = entry.metadata().await?;
            if metadata.is_file() && validate("chunk", &name).is_ok() {
                chunks.push(Chunk {
                    name,
                    size: i64::try_from(metadata.len()).unwrap_or(i64::MAX),
                });
            }
        }
        Ok(sorted(chunks))
    }

    pub async fn assemble(
        &self,
        user_id: i64,
        upload: &str,
        expected_size: Option<i64>,
        limit: Option<i64>,
    ) -> Result<StoredBlob> {
        let folder = self.folder(user_id, upload)?;
        let chunks = self.chunks(user_id, upload).await?;
        let total: i64 = chunks.iter().map(|chunk| chunk.size).sum();
        if expected_size.is_some_and(|expected| expected != total) {
            return Err(Error::invalid(
                "size",
                "the chunks do not add up to the expected size",
            ));
        }
        let parts: Vec<PathBuf> = chunks
            .iter()
            .map(|chunk| folder.join(&chunk.name))
            .collect();
        self.blobs.join(&parts, limit).await
    }

    pub async fn finish(&self, user_id: i64, upload: &str) -> Result<()> {
        match fs::remove_dir_all(self.folder(user_id, upload)?).await {
            Err(error) if error.kind() != ErrorKind::NotFound => Err(error.into()),
            _ => Ok(()),
        }
    }

    pub async fn delete_chunk(&self, user_id: i64, upload: &str, chunk: &str) -> Result<()> {
        validate("chunk", chunk)?;
        fs::remove_file(self.folder(user_id, upload)?.join(chunk))
            .await
            .map_err(not_found)
    }

    pub async fn abort(&self, user_id: i64, upload: &str) -> Result<()> {
        fs::remove_dir_all(self.folder(user_id, upload)?)
            .await
            .map_err(not_found)
    }

    pub async fn sweep_stale(&self) -> Result<u64> {
        let mut removed = 0;
        let mut users = fs::read_dir(&self.root).await?;
        while let Some(user) = users.next_entry().await? {
            if user.metadata().await?.is_dir() {
                removed += sweep_user(&user.path()).await?;
            }
        }
        Ok(removed)
    }
}

async fn write_stream<S, E>(path: &Path, body: S, room: Option<i64>) -> Result<()>
where
    S: Stream<Item = std::result::Result<Bytes, E>> + Send,
    E: Into<Box<dyn std::error::Error + Send + Sync>>,
{
    if let Some(parent) = path.parent()
        && !fs::try_exists(parent).await.map_err(not_found)?
    {
        return Err(Error::NotFound);
    }
    write_file(path.to_path_buf(), body, room, false, None::<()>).await?;

    Ok(())
}

async fn discard(path: &Path) {
    if let Err(error) = fs::remove_file(path).await
        && error.kind() != ErrorKind::NotFound
    {
        tracing::warn!(%error, "could not remove a partial chunk");
    }
}

async fn sweep_user(user: &Path) -> Result<u64> {
    let mut removed = 0;
    let mut uploads = fs::read_dir(user).await?;
    while let Some(upload) = uploads.next_entry().await? {
        let metadata = upload.metadata().await?;
        let age = metadata.modified()?.elapsed().unwrap_or(Duration::ZERO);
        if metadata.is_dir() && age >= STALE_AFTER {
            fs::remove_dir_all(upload.path()).await?;
            removed += 1;
        }
    }
    let _ = fs::remove_dir(user).await;
    Ok(removed)
}

async fn count_dirs(folder: &Path) -> Result<usize> {
    let mut count = 0;
    let mut entries = fs::read_dir(folder).await?;
    while let Some(entry) = entries.next_entry().await? {
        count += usize::from(entry.metadata().await?.is_dir());
    }
    Ok(count)
}
