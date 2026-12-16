use std::collections::HashMap;

use super::{TeamFolder, TeamGroup, Teams};
use crate::{Error, Result};

const FOLDERS: &str = "SELECT tf.id, tf.name, tf.node_id, tf.account_id, u.quota_bytes, \
     COALESCE((SELECT r.size FROM nodes r WHERE r.owner_id = tf.account_id AND r.parent_id IS NULL), 0) AS used, \
     COALESCE((SELECT sum(t.size) FROM nodes t WHERE t.owner_id = tf.account_id \
       AND t.trashed_at IS NOT NULL AND t.id <> tf.node_id), 0)::bigint AS trashed, \
     tf.created_at, tf.deleted_at FROM team_folders tf JOIN users u ON u.id = tf.account_id \
     WHERE ($1::bigint IS NULL OR tf.id = $1) ORDER BY lower(tf.name), tf.id";

const GROUPS: &str = "SELECT tg.team_id, tg.group_id, g.name, tg.permissions \
     FROM team_folder_groups tg JOIN groups g ON g.id = tg.group_id ORDER BY lower(g.name)";

#[derive(sqlx::FromRow)]
struct FolderRow {
    id: i64,
    name: String,
    node_id: i64,
    account_id: i64,
    quota_bytes: Option<i64>,
    used: i64,
    trashed: i64,
    created_at: i64,
    deleted_at: Option<i64>,
}

#[derive(sqlx::FromRow)]
struct GroupRow {
    team_id: i64,
    #[sqlx(flatten)]
    group: TeamGroup,
}

impl Teams {
    pub async fn list(&self) -> Result<Vec<TeamFolder>> {
        self.load(None).await
    }

    pub async fn find(&self, id: i64) -> Result<TeamFolder> {
        self.load(Some(id))
            .await?
            .into_iter()
            .next()
            .ok_or(Error::NotFound)
    }

    async fn load(&self, only: Option<i64>) -> Result<Vec<TeamFolder>> {
        let rows: Vec<FolderRow> = sqlx::query_as(FOLDERS)
            .bind(only)
            .fetch_all(&self.db)
            .await?;
        let groups: Vec<GroupRow> = sqlx::query_as(GROUPS).fetch_all(&self.db).await?;
        let mut by_team: HashMap<i64, Vec<TeamGroup>> = HashMap::new();
        for row in groups {
            by_team.entry(row.team_id).or_default().push(row.group);
        }
        Ok(rows
            .into_iter()
            .map(|row| TeamFolder {
                groups: by_team.remove(&row.id).unwrap_or_default(),
                id: row.id,
                name: row.name,
                node_id: row.node_id,
                account_id: row.account_id,
                quota_bytes: row.quota_bytes,
                used: row.used,
                trashed: row.trashed,
                created_at: row.created_at,
                deleted_at: row.deleted_at,
            })
            .collect())
    }
}
