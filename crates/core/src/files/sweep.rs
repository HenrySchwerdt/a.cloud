use std::time::Duration;

use super::Files;
use crate::blobs::LOCK_BLOB;
use crate::secret::unix_now;
use crate::{Error, Result};

const GRACE_SECONDS: i64 = 3600;
const BATCH: i64 = 500;

const CANDIDATES: &str = include_str!("../../sql/files/dead_blob_candidates.sql");

const CLAIM: &str = include_str!("../../sql/files/claim_dead_blob.sql");

impl Files {
    pub async fn sweep_blobs(&self) -> Result<u64> {
        let mut guard = self.db.acquire().await?.detach();
        let is_free: bool = sqlx::query_scalar("SELECT pg_try_advisory_lock_shared($1, $2)")
            .bind(crate::backup::BACKUP_LOCK.0)
            .bind(crate::backup::BACKUP_LOCK.1)
            .fetch_one(&mut guard)
            .await?;
        if !is_free {
            tracing::info!("a backup is running, the blob sweep waits");
            return Ok(0);
        }
        let removed = self.sweep_unguarded().await;
        drop(guard);
        removed
    }

    async fn sweep_unguarded(&self) -> Result<u64> {
        let cutoff = unix_now() - GRACE_SECONDS;
        let mut removed = 0_u64;
        let mut cursor = String::new();
        loop {
            let batch: Vec<String> = sqlx::query_scalar(CANDIDATES)
                .bind(cutoff)
                .bind(&cursor)
                .bind(BATCH)
                .fetch_all(&self.db)
                .await?;
            let Some(last) = batch.last() else {
                return Ok(removed);
            };
            cursor.clone_from(last);
            for hash in &batch {
                removed += u64::from(self.sweep_one(hash, cutoff).await?);
            }
        }
    }

    async fn sweep_one(&self, hash: &str, cutoff: i64) -> Result<bool> {
        let mut tx = self.db.begin().await?;
        sqlx::query(LOCK_BLOB)
            .bind(hash)
            .fetch_one(&mut *tx)
            .await?;
        let claimed: Option<bool> = sqlx::query_scalar(CLAIM)
            .bind(hash)
            .bind(cutoff)
            .fetch_optional(&mut *tx)
            .await?;
        let outcome = match claimed {
            None => Outcome::Keep,
            Some(true) => Outcome::Forget,
            Some(false) => self.dispose(hash).await?,
        };
        match outcome {
            Outcome::Keep => tx.rollback().await?,
            Outcome::Forget | Outcome::Removed => tx.commit().await?,
        }
        Ok(matches!(outcome, Outcome::Removed))
    }

    async fn dispose(&self, hash: &str) -> Result<Outcome> {
        let path = match self.blobs.path(hash) {
            Ok(path) => path,
            Err(Error::Invalid { .. }) => return Ok(Outcome::Forget),
            Err(error) => return Err(error),
        };
        match tokio::fs::metadata(&path).await {
            Ok(metadata) => {
                let age = metadata.modified()?.elapsed().unwrap_or(Duration::ZERO);
                if age < Duration::from_secs(GRACE_SECONDS.unsigned_abs()) {
                    return Ok(Outcome::Keep);
                }
                self.blobs.remove(hash).await?;
                Ok(Outcome::Removed)
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(Outcome::Forget),
            Err(error) => Err(error.into()),
        }
    }
}

#[derive(Clone, Copy)]
enum Outcome {
    Keep,
    Forget,
    Removed,
}
