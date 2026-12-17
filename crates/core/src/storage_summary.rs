use sqlx::PgPool;

use crate::Result;

const TOP: i64 = 10;
const NEAR_PERCENT: i64 = 80;

#[derive(Clone, Debug, PartialEq, Eq, sqlx::FromRow)]
pub struct UserUsage {
    pub id: i64,
    pub username: String,
    pub display_name: String,
    pub used: i64,
    pub trashed: i64,
    pub quota: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StorageSummary {
    pub used: i64,
    pub trashed: i64,
    pub top: Vec<UserUsage>,
    pub near_quota: Vec<UserUsage>,
}

const USAGE: &str = "SELECT u.id, u.username, u.display_name, u.quota_bytes AS quota,
        coalesce(sum(n.size) FILTER (WHERE n.trashed_at IS NULL), 0)::bigint AS used,
        coalesce(sum(n.size) FILTER (WHERE n.trashed_at IS NOT NULL), 0)::bigint AS trashed
     FROM users u LEFT JOIN nodes n ON n.owner_id = u.id AND NOT n.is_dir
     WHERE NOT u.is_team AND u.deleted_at IS NULL
     GROUP BY u.id";

pub async fn summary(db: &PgPool) -> Result<StorageSummary> {
    let top = sqlx::query_as(&format!("SELECT * FROM ({USAGE}) usage WHERE used + trashed > 0 ORDER BY used + trashed DESC, id LIMIT $1"))
        .bind(TOP)
        .fetch_all(db)
        .await?;
    let near_quota = sqlx::query_as(&format!(
        "SELECT * FROM ({USAGE}) usage WHERE quota > 0 AND (used + trashed) * 100 / quota >= $1 ORDER BY (used + trashed)::float8 / quota DESC, id"
    ))
    .bind(NEAR_PERCENT)
    .fetch_all(db)
    .await?;
    let (used, trashed): (i64, i64) = sqlx::query_as(
        "SELECT coalesce(sum(size) FILTER (WHERE trashed_at IS NULL), 0)::bigint,
                coalesce(sum(size) FILTER (WHERE trashed_at IS NOT NULL), 0)::bigint
         FROM nodes WHERE NOT is_dir",
    )
    .fetch_one(db)
    .await?;
    Ok(StorageSummary {
        used,
        trashed,
        top,
        near_quota,
    })
}
