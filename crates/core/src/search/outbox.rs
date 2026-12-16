use sqlx::{FromRow, PgConnection};

use super::{Kind, Search};
use crate::Result;
use crate::secret::unix_now;

pub const MAX_ATTEMPTS: i32 = 10;
pub const STALE_CLAIM_SECONDS: i64 = 300;
const BACKOFF_SECONDS: i64 = 5;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Op {
    Upsert = 1,
    Delete = 2,
    Subtree = 3,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Lane {
    Fast = 0,
    Slow = 1,
}

#[derive(Clone, Debug, FromRow)]
pub struct Job {
    pub id: i64,
    pub kind: i16,
    pub ref_id: i64,
    pub op: i16,
    pub lane: i16,
    pub attempts: i32,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Backlog {
    pub pending: i64,
    pub claimed: i64,
    pub dead: i64,
}

pub async fn touch(
    connection: &mut PgConnection,
    kind: Kind,
    id: i64,
    op: Op,
    lane: Lane,
    delay_seconds: i32,
) -> Result<()> {
    touch_code(connection, kind.code(), id, op, lane, delay_seconds).await
}

pub(super) async fn touch_code(
    connection: &mut PgConnection,
    code: i16,
    id: i64,
    op: Op,
    lane: Lane,
    delay_seconds: i32,
) -> Result<()> {
    sqlx::query("SELECT search_touch($1, $2, $3, $4, $5)")
        .bind(code)
        .bind(id)
        .bind(op as i16)
        .bind(lane as i16)
        .bind(delay_seconds)
        .execute(connection)
        .await?;
    Ok(())
}

impl Search {
    pub async fn claim(&self, worker: &str, lane: Lane, limit: i64) -> Result<Vec<Job>> {
        let now = unix_now();
        self.release_stale(now).await?;
        Ok(sqlx::query_as(
            "WITH picked AS (
                 SELECT id FROM search_outbox
                 WHERE claimed_by IS NULL AND lane = $2 AND run_after <= $3 AND attempts < $5
                 ORDER BY run_after, id LIMIT $4 FOR UPDATE SKIP LOCKED
             )
             UPDATE search_outbox o SET claimed_by = $1, claimed_at = $3
             FROM picked WHERE o.id = picked.id
             RETURNING o.id, o.kind, o.ref_id, o.op, o.lane, o.attempts",
        )
        .bind(worker)
        .bind(lane as i16)
        .bind(now)
        .bind(limit)
        .bind(MAX_ATTEMPTS)
        .fetch_all(&self.db)
        .await?)
    }

    pub async fn complete(&self, job: &Job) -> Result<()> {
        sqlx::query("DELETE FROM search_outbox WHERE id = $1")
            .bind(job.id)
            .execute(&self.db)
            .await?;
        Ok(())
    }

    pub async fn fail(&self, job: &Job, error: &str) -> Result<()> {
        let mut tx = self.db.begin().await?;
        let twin: bool = sqlx::query_scalar(
            "SELECT EXISTS (SELECT 1 FROM search_outbox t JOIN search_outbox o
                 ON o.kind = t.kind AND o.ref_id = t.ref_id AND o.lane = t.lane
                 WHERE o.id = $1 AND t.claimed_by IS NULL)",
        )
        .bind(job.id)
        .fetch_one(&mut *tx)
        .await?;
        if twin {
            sqlx::query("DELETE FROM search_outbox WHERE id = $1")
                .bind(job.id)
                .execute(&mut *tx)
                .await?;
        } else {
            sqlx::query(
                "UPDATE search_outbox SET claimed_by = NULL, claimed_at = NULL,
                     attempts = attempts + 1, last_error = left($2, 500),
                     run_after = $3 + $4 * (attempts + 1) * (attempts + 1)
                 WHERE id = $1",
            )
            .bind(job.id)
            .bind(error)
            .bind(unix_now())
            .bind(BACKOFF_SECONDS)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    async fn release_stale(&self, now: i64) -> Result<()> {
        sqlx::query(
            "DELETE FROM search_outbox o WHERE o.claimed_by IS NOT NULL AND o.claimed_at < $1
             AND EXISTS (SELECT 1 FROM search_outbox t WHERE t.kind = o.kind AND t.ref_id = o.ref_id
                         AND t.lane = o.lane AND t.claimed_by IS NULL)",
        )
        .bind(now - STALE_CLAIM_SECONDS)
        .execute(&self.db)
        .await?;
        sqlx::query(
            "UPDATE search_outbox SET claimed_by = NULL, claimed_at = NULL, attempts = attempts + 1
             WHERE claimed_by IS NOT NULL AND claimed_at < $1",
        )
        .bind(now - STALE_CLAIM_SECONDS)
        .execute(&self.db)
        .await?;
        Ok(())
    }

    pub async fn backlog(&self) -> Result<Backlog> {
        let (pending, claimed, dead): (i64, i64, i64) = sqlx::query_as(
            "SELECT count(*) FILTER (WHERE claimed_by IS NULL AND attempts < $1),
                    count(*) FILTER (WHERE claimed_by IS NOT NULL),
                    count(*) FILTER (WHERE claimed_by IS NULL AND attempts >= $1)
             FROM search_outbox",
        )
        .bind(MAX_ATTEMPTS)
        .fetch_one(&self.db)
        .await?;
        Ok(Backlog {
            pending,
            claimed,
            dead,
        })
    }
}
