use std::str::FromStr;

use calcard::common::timezone::Tz;
use sqlx::PgPool;

use std::time::Duration;

use crate::secret::unix_now;
use crate::throttle::Throttle;
use crate::users::Users;
use crate::{Error, Result};

pub const NOTIFICATION_APPS: [&str; 8] = [
    "files", "calendar", "contacts", "projects", "wiki", "chat", "mail", "calls",
];
pub const MAX_AVATAR_BYTES: usize = 512 * 1024;

#[derive(Clone)]
pub struct Profiles {
    db: PgPool,
    users: Users,
    exports: Throttle,
}

const EXPORTS_PER_HOUR: u32 = 3;

#[derive(Clone, Debug, PartialEq, Eq, sqlx::FromRow)]
pub struct ExportedFile {
    pub id: i64,
    pub parent_id: Option<i64>,
    pub name: String,
    pub is_dir: bool,
    pub size: i64,
    pub mtime: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ExportedCollection {
    pub kind: String,
    pub name: String,
    pub body: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Export {
    pub files: Vec<ExportedFile>,
    pub collections: Vec<ExportedCollection>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Avatar {
    pub png: Vec<u8>,
    pub version: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Preference {
    pub app: &'static str,
    pub enabled: bool,
}

impl Profiles {
    pub(crate) fn new(db: PgPool, users: Users) -> Self {
        Self {
            db,
            users,
            exports: Throttle::new(EXPORTS_PER_HOUR, Duration::from_secs(3600)),
        }
    }

    pub fn allow_export(&self, user: i64) -> Result<()> {
        let key = user.to_string();
        self.exports.check(&key)?;
        self.exports.record_failure(&key);
        Ok(())
    }

    pub async fn export(&self, user: i64) -> Result<Export> {
        let files = sqlx::query_as(
            "SELECT id, parent_id, name, is_dir, size, mtime FROM nodes
             WHERE owner_id = $1 AND parent_id IS NOT NULL AND trashed_at IS NULL ORDER BY id",
        )
        .bind(user)
        .fetch_all(&self.db)
        .await?;
        let rows: Vec<(String, String, String)> = sqlx::query_as(
            "SELECT c.kind, c.display_name, string_agg(o.data, E'\r\n' ORDER BY o.uri)
             FROM dav_collections c JOIN dav_objects o ON o.collection_id = c.id
             WHERE c.owner_id = $1 GROUP BY c.id, c.kind, c.display_name ORDER BY c.id",
        )
        .bind(user)
        .fetch_all(&self.db)
        .await?;
        Ok(Export {
            files,
            collections: rows
                .into_iter()
                .map(|(kind, name, body)| ExportedCollection { kind, name, body })
                .collect(),
        })
    }

    pub async fn time_zone(&self, user: i64) -> Result<String> {
        Ok(
            sqlx::query_scalar("SELECT time_zone FROM users WHERE id = $1")
                .bind(user)
                .fetch_optional(&self.db)
                .await?
                .unwrap_or_default(),
        )
    }

    pub async fn set_time_zone(&self, user: i64, zone: &str) -> Result<()> {
        let zone = zone.trim();
        if !zone.is_empty() && (zone.len() > 64 || Tz::from_str(zone).is_err()) {
            return Err(Error::invalid("timeZone", "unknown time zone"));
        }
        let changed = sqlx::query("UPDATE users SET time_zone = $2 WHERE id = $1 AND NOT is_team")
            .bind(user)
            .bind(zone)
            .execute(&self.db)
            .await?;
        if changed.rows_affected() == 0 {
            return Err(Error::NotFound);
        }
        Ok(())
    }

    pub async fn set_identity(
        &self,
        user: i64,
        display_name: &str,
        email: Option<&str>,
    ) -> Result<()> {
        let name = display_name.trim();
        if name.is_empty() || name.chars().count() > 128 {
            return Err(Error::invalid("displayName", "use 1 to 128 characters"));
        }
        let email = email.map(str::trim).filter(|text| !text.is_empty());
        if email.is_some_and(|text| text.len() > 254 || !text.contains('@')) {
            return Err(Error::invalid("email", "this is not an email address"));
        }
        let changed = sqlx::query(
            "UPDATE users SET display_name = $2, email = $3 WHERE id = $1 AND NOT is_team",
        )
        .bind(user)
        .bind(name)
        .bind(email)
        .execute(&self.db)
        .await
        .map_err(|error| Error::from(error).or_exists("email"))?;
        if changed.rows_affected() == 0 {
            return Err(Error::NotFound);
        }
        self.users.invalidate();
        Ok(())
    }

    pub async fn avatar(&self, user: i64) -> Result<Option<Avatar>> {
        let found: Option<(Vec<u8>, i64)> =
            sqlx::query_as("SELECT png, updated_at FROM user_avatars WHERE user_id = $1")
                .bind(user)
                .fetch_optional(&self.db)
                .await?;
        Ok(found.map(|(png, version)| Avatar { png, version }))
    }

    pub async fn avatar_version(&self, user: i64) -> Result<Option<i64>> {
        Ok(
            sqlx::query_scalar("SELECT updated_at FROM user_avatars WHERE user_id = $1")
                .bind(user)
                .fetch_optional(&self.db)
                .await?,
        )
    }

    pub async fn set_avatar(&self, user: i64, png: &[u8]) -> Result<i64> {
        if png.is_empty() || png.len() > MAX_AVATAR_BYTES {
            return Err(Error::invalid("avatar", "the picture is too large"));
        }
        let version = unix_now();
        sqlx::query(
            "INSERT INTO user_avatars (user_id, png, updated_at) VALUES ($1, $2, $3)
             ON CONFLICT (user_id) DO UPDATE SET png = excluded.png, updated_at = excluded.updated_at",
        )
        .bind(user)
        .bind(png)
        .bind(version)
        .execute(&self.db)
        .await?;
        Ok(version)
    }

    pub async fn remove_avatar(&self, user: i64) -> Result<()> {
        sqlx::query("DELETE FROM user_avatars WHERE user_id = $1")
            .bind(user)
            .execute(&self.db)
            .await?;
        Ok(())
    }

    pub async fn preferences(&self, user: i64) -> Result<Vec<Preference>> {
        let stored: Vec<(String, bool)> =
            sqlx::query_as("SELECT app, enabled FROM notification_preferences WHERE user_id = $1")
                .bind(user)
                .fetch_all(&self.db)
                .await?;
        Ok(NOTIFICATION_APPS
            .iter()
            .map(|app| Preference {
                app,
                enabled: stored
                    .iter()
                    .find(|(name, _)| name == app)
                    .is_none_or(|(_, enabled)| *enabled),
            })
            .collect())
    }

    pub async fn wants(&self, user: i64, app: &str) -> Result<bool> {
        let stored: Option<bool> = sqlx::query_scalar(
            "SELECT enabled FROM notification_preferences WHERE user_id = $1 AND app = $2",
        )
        .bind(user)
        .bind(app)
        .fetch_optional(&self.db)
        .await?;
        Ok(stored.unwrap_or(true))
    }

    pub async fn set_preference(&self, user: i64, app: &str, enabled: bool) -> Result<()> {
        if !NOTIFICATION_APPS.contains(&app) {
            return Err(Error::invalid("app", "unknown app"));
        }
        sqlx::query(
            "INSERT INTO notification_preferences (user_id, app, enabled) VALUES ($1, $2, $3)
             ON CONFLICT (user_id, app) DO UPDATE SET enabled = excluded.enabled",
        )
        .bind(user)
        .bind(app)
        .bind(enabled)
        .execute(&self.db)
        .await?;
        Ok(())
    }
}
