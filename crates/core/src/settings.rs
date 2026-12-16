use sqlx::PgPool;

use crate::Result;

#[derive(Clone)]
pub struct Settings {
    db: PgPool,
}

impl Settings {
    pub(crate) const fn new(db: PgPool) -> Self {
        Self { db }
    }

    pub async fn get(&self, key: &str) -> Result<Option<String>> {
        Ok(
            sqlx::query_scalar("SELECT value FROM settings WHERE key = $1")
                .bind(key)
                .fetch_optional(&self.db)
                .await?,
        )
    }

    pub async fn insert_if_absent(&self, key: &str, value: &str) -> Result<String> {
        Ok(sqlx::query_scalar(
            "INSERT INTO settings (key, value) VALUES ($1, $2) \
             ON CONFLICT (key) DO UPDATE SET key = settings.key RETURNING value",
        )
        .bind(key)
        .bind(value)
        .fetch_one(&self.db)
        .await?)
    }

    pub async fn get_days(&self, key: &str, default: i64) -> Result<i64> {
        let stored = self.get(key).await?;
        Ok(stored
            .and_then(|text| text.trim().parse::<i64>().ok())
            .filter(|days| *days >= 1)
            .unwrap_or(default))
    }

    pub async fn set(&self, key: &str, value: &str) -> Result<()> {
        sqlx::query(
            "INSERT INTO settings (key, value) VALUES ($1, $2)
             ON CONFLICT (key) DO UPDATE SET value = excluded.value",
        )
        .bind(key)
        .bind(value)
        .execute(&self.db)
        .await?;
        Ok(())
    }
}
