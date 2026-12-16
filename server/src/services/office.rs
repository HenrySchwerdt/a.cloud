use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, SystemTime};

use acloud_office::{
    OfficeError, OfficeKind, OpenMeta, Saved, blank_in_child, child_program, open_in_child, part_in_child,
    save_in_child, split_open,
};
use flate2::Compression;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use serde::{Deserialize, Serialize};
use tokio::sync::{Mutex as AsyncMutex, OwnedSemaphorePermit, Semaphore};

pub const BLANK_KEY: &str = "blank";
const PER_PERSON: usize = 2;
const CACHE_MAX_BYTES: u64 = 1024 * 1024 * 1024;
const CACHE_MAX_AGE: Duration = Duration::from_secs(30 * 24 * 3600);
const STALE_TEMPORARY: Duration = Duration::from_secs(3600);

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Remembered {
    Ok(OpenMeta),
    Failed { code: String, message: String },
}

pub struct Office {
    program: PathBuf,
    cache: PathBuf,
    permits: Arc<Semaphore>,
    turns: Mutex<HashMap<String, Arc<AsyncMutex<()>>>>,
    people: Mutex<HashMap<i64, Arc<Semaphore>>>,
}

type Fallible<T> = Result<T, OfficeError>;

impl Office {
    pub fn new(program: Option<PathBuf>, cache: PathBuf) -> Self {
        let workers = std::thread::available_parallelism()
            .map_or(2, usize::from)
            .max(2);
        Self {
            program: program.or_else(|| child_program().ok()).unwrap_or_default(),
            cache,
            permits: Arc::new(Semaphore::new(workers)),
            turns: Mutex::default(),
            people: Mutex::default(),
        }
    }

    async fn slot(&self, user_id: i64) -> Fallible<(OwnedSemaphorePermit, OwnedSemaphorePermit)> {
        let mine = {
            let mut people = self.people.lock().unwrap_or_else(PoisonError::into_inner);
            if people.len() > 1024 {
                people.retain(|_, permits| Arc::strong_count(permits) > 1);
            }
            Arc::clone(
                people
                    .entry(user_id)
                    .or_insert_with(|| Arc::new(Semaphore::new(PER_PERSON))),
            )
        };
        let person = mine.try_acquire_owned().map_err(|_| OfficeError::Busy)?;
        let all = Arc::clone(&self.permits)
            .acquire_owned()
            .await
            .map_err(|_| OfficeError::Child("stopped".into()))?;
        Ok((person, all))
    }

    fn path(&self, key: &str, suffix: &str) -> PathBuf {
        let shard = key.get(..2).unwrap_or("00");
        self.cache.join(shard).join(format!("{key}.{suffix}"))
    }

    fn turn(&self, key: &str) -> Arc<AsyncMutex<()>> {
        let mut turns = self.turns.lock().unwrap_or_else(PoisonError::into_inner);
        if turns.len() > 1024 {
            turns.retain(|_, turn| Arc::strong_count(turn) > 1);
        }
        Arc::clone(turns.entry(key.to_owned()).or_default())
    }

    pub async fn remembered(&self, key: &str) -> Option<Remembered> {
        let bytes = tokio::fs::read(self.path(key, "meta")).await.ok()?;
        serde_json::from_slice(&bytes).ok()
    }

    pub async fn opened(
        &self,
        user_id: i64,
        source: &Path,
        key: &str,
        kind: OfficeKind,
    ) -> Fallible<Remembered> {
        if let Some(known) = self.remembered(key).await {
            return Ok(known);
        }
        let turn = self.turn(key);
        let _alone = turn.lock().await;
        if let Some(known) = self.remembered(key).await {
            return Ok(known);
        }
        let _slot = self.slot(user_id).await?;
        match open_in_child(&self.program, kind, source).await {
            Ok(output) => self.remember_open(key, &output).await,
            Err(
                error @ (OfficeError::Limit(_)
                | OfficeError::Package(_)
                | OfficeError::Unsafe(_)
                | OfficeError::Xml(_)
                | OfficeError::Missing(_)),
            ) => {
                let failed = Remembered::Failed {
                    code: error.code().to_owned(),
                    message: error.to_string(),
                };
                self.store(key, &failed, None).await?;
                Ok(failed)
            }
            Err(error) => Err(error),
        }
    }

    pub async fn remember_open(&self, key: &str, output: &[u8]) -> Fallible<Remembered> {
        let (meta, model) = split_open(output)?;
        let remembered = Remembered::Ok(meta);
        self.store(key, &remembered, Some(model.to_vec())).await?;
        Ok(remembered)
    }

    async fn store(
        &self,
        key: &str,
        remembered: &Remembered,
        model: Option<Vec<u8>>,
    ) -> Fallible<()> {
        let meta = self.path(key, "meta");
        if let Some(parent) = meta.parent() {
            tokio::fs::create_dir_all(parent).await?;
        }
        if let Some(model) = model {
            let zipped = tokio::task::spawn_blocking(move || gzip(&model))
                .await
                .map_err(|_| OfficeError::Child("stopped".into()))??;
            write_atomic(&self.path(key, "model.gz"), &zipped).await?;
        }
        let json = serde_json::to_vec(remembered).map_err(|e| OfficeError::Model(e.to_string()))?;
        write_atomic(&meta, &json).await
    }

    pub async fn model_gz(&self, key: &str) -> Option<Vec<u8>> {
        tokio::fs::read(self.path(key, "model.gz")).await.ok()
    }

    pub async fn model_json(&self, key: &str) -> Option<Vec<u8>> {
        let zipped = self.model_gz(key).await?;
        tokio::task::spawn_blocking(move || gunzip(&zipped))
            .await
            .ok()?
            .ok()
    }

    pub async fn blank_model(&self, user_id: i64, kind: OfficeKind) -> Fallible<String> {
        let key = format!("{BLANK_KEY}-{}", kind.argument());
        let key = key.as_str();
        if self.remembered(key).await.is_none() {
            let _slot = self.slot(user_id).await?;
            let bytes = blank_in_child(&self.program, kind).await?;
            let scratch = self.path(key, "blank");
            write_atomic(&scratch, &bytes).await?;
            let output = open_in_child(&self.program, kind, &scratch).await?;
            self.remember_open(key, &output).await?;
        }
        Ok(key.to_owned())
    }

    pub async fn blank_bytes(&self, user_id: i64, kind: OfficeKind) -> Fallible<Vec<u8>> {
        let _slot = self.slot(user_id).await?;
        blank_in_child(&self.program, kind).await
    }

    pub async fn save(
        &self,
        user_id: i64,
        kind: OfficeKind,
        source: &Path,
        model_json: &[u8],
    ) -> Fallible<Saved> {
        let _slot = self.slot(user_id).await?;
        save_in_child(&self.program, kind, source, model_json).await
    }

    pub async fn part(
        &self,
        user_id: i64,
        kind: OfficeKind,
        source: &Path,
        part: &str,
    ) -> Fallible<Vec<u8>> {
        let _slot = self.slot(user_id).await?;
        part_in_child(&self.program, kind, source, part).await
    }
}

struct Cached {
    path: PathBuf,
    key: String,
    size: u64,
    modified: SystemTime,
}

impl Office {
    pub async fn sweep(&self, blobs: &acloud_core::Blobs) -> u64 {
        let mut removed = 0;
        let mut kept: Vec<Cached> = Vec::new();
        for entry in self.cached().await {
            let is_blank = entry.key.starts_with(BLANK_KEY);
            let is_orphan = !is_blank && blobs.path(&entry.key).map_or(true, |path| !path.exists());
            let is_old = entry.modified.elapsed().unwrap_or_default() > CACHE_MAX_AGE;
            let is_stale = entry
                .path
                .extension()
                .is_some_and(|e| e.to_string_lossy().starts_with("tmp"))
                && entry.modified.elapsed().unwrap_or_default() > STALE_TEMPORARY;
            if is_orphan || (is_old && !is_blank) || is_stale {
                removed += u64::from(tokio::fs::remove_file(&entry.path).await.is_ok());
            } else {
                kept.push(entry);
            }
        }
        removed + Self::trim(kept, CACHE_MAX_BYTES).await
    }

    async fn trim(mut kept: Vec<Cached>, cap: u64) -> u64 {
        let mut total: u64 = kept.iter().map(|entry| entry.size).sum();
        kept.sort_by_key(|entry| entry.modified);
        let mut removed = 0;
        for entry in kept {
            if total <= cap {
                break;
            }
            if tokio::fs::remove_file(&entry.path).await.is_ok() {
                total = total.saturating_sub(entry.size);
                removed += 1;
            }
        }
        removed
    }

    async fn cached(&self) -> Vec<Cached> {
        let mut found = Vec::new();
        let Ok(mut shards) = tokio::fs::read_dir(&self.cache).await else {
            return found;
        };
        while let Ok(Some(shard)) = shards.next_entry().await {
            let Ok(mut files) = tokio::fs::read_dir(shard.path()).await else {
                continue;
            };
            while let Ok(Some(file)) = files.next_entry().await {
                let Ok(meta) = file.metadata().await else {
                    continue;
                };
                let name = file.file_name().to_string_lossy().into_owned();
                let key = name.split('.').next().unwrap_or_default().to_owned();
                found.push(Cached {
                    path: file.path(),
                    key,
                    size: meta.len(),
                    modified: meta.modified().unwrap_or(SystemTime::UNIX_EPOCH),
                });
            }
        }
        found
    }
}

async fn write_atomic(path: &Path, bytes: &[u8]) -> Fallible<()> {
    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent).await?;
    }
    let scratch = path.with_extension(format!("tmp{}", laravel::str::random(8)));
    tokio::fs::write(&scratch, bytes).await?;
    tokio::fs::rename(&scratch, path).await?;
    Ok(())
}

pub fn gzip(bytes: &[u8]) -> Fallible<Vec<u8>> {
    let mut encoder = GzEncoder::new(Vec::new(), Compression::fast());
    encoder.write_all(bytes)?;
    Ok(encoder.finish()?)
}

pub fn gunzip(bytes: &[u8]) -> Fallible<Vec<u8>> {
    let mut out = Vec::new();
    GzDecoder::new(bytes).read_to_end(&mut out)?;
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch() -> PathBuf {
        let path = std::env::temp_dir().join(format!("acloud-office-{}", laravel::str::random(10)));
        std::fs::create_dir_all(&path).expect("scratch");
        path
    }

    fn put(cache: &Path, key: &str, suffix: &str, bytes: usize) -> PathBuf {
        let shard = cache.join(key.get(..2).unwrap_or("00"));
        std::fs::create_dir_all(&shard).expect("shard");
        let path = shard.join(format!("{key}.{suffix}"));
        std::fs::write(&path, vec![b'x'; bytes]).expect("write");
        path
    }

    fn age(path: &Path, seconds: u64) {
        let file = std::fs::File::options()
            .write(true)
            .open(path)
            .expect("open");
        file.set_modified(SystemTime::now() - Duration::from_secs(seconds))
            .expect("age");
    }

    #[tokio::test]
    async fn the_sweep_removes_what_has_no_blob_what_is_old_and_what_is_over_the_cap() {
        let root = scratch();
        let blobs = acloud_core::Blobs::open(&root.join("data")).expect("blobs");
        let chunks = futures_util::stream::iter([Ok::<_, std::io::Error>(bytes::Bytes::from("x"))]);
        let live = blobs.store(chunks, None).await.expect("store").hash;
        let office = Office::new(None, root.join("office"));
        let orphan = "f".repeat(64);
        let kept = put(&office.cache, &live, "meta", 10);
        let kept_model = put(&office.cache, &live, "model.gz", 10);
        let gone = put(&office.cache, &orphan, "model.gz", 10);
        let blank = put(&office.cache, "blank-document", "meta", 10);

        let removed = office.sweep(&blobs).await;
        assert_eq!(removed, 1);
        assert!(kept.exists() && kept_model.exists() && blank.exists() && !gone.exists());

        age(&kept_model, 31 * 24 * 3600);
        assert_eq!(office.sweep(&blobs).await, 1, "old entries go");
        assert!(!kept_model.exists() && kept.exists());
        std::fs::remove_dir_all(&root).expect("clean");
    }

    #[tokio::test]
    async fn the_cache_is_trimmed_oldest_first_to_its_size_cap() {
        let root = scratch();
        let office = Office::new(None, root.join("office"));
        let oldest = put(&office.cache, &"a".repeat(64), "model.gz", 600);
        let middle = put(&office.cache, &"b".repeat(64), "model.gz", 600);
        let newest = put(&office.cache, &"c".repeat(64), "model.gz", 600);
        age(&oldest, 300);
        age(&middle, 200);
        age(&newest, 100);
        let entries = office.cached().await;
        assert_eq!(Office::trim(entries, 1300).await, 1);
        assert!(!oldest.exists() && middle.exists() && newest.exists());
        std::fs::remove_dir_all(&root).expect("clean");
    }

    #[tokio::test]
    async fn conversions_are_limited_per_person_and_do_not_block_other_people() {
        let mut office = Office::new(None, scratch().join("office"));
        office.permits = Arc::new(Semaphore::new(8));
        let first = office.slot(1).await.expect("first");
        let second = office.slot(1).await.expect("second");
        assert!(matches!(office.slot(1).await, Err(OfficeError::Busy)));
        let other = office.slot(2).await.expect("another person is not held up");
        drop((first, second, other));
        assert!(
            office.slot(1).await.is_ok(),
            "a finished conversion frees the place"
        );
    }
}
