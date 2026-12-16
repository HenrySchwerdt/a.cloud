use std::sync::LazyLock;

use sqlx::PgConnection;

use super::limits::{require_depth, require_node_room};
use super::names::{validate_checksum, validate_name};
use super::sql::assemble;
use super::txn::{Held, bump, mark_dead};
use super::{Condition, Entry, Files, Node, Permissions, Put, Written, read};
use crate::locks::Probe;
use crate::secret::unix_now;
use crate::{Error, Result};

const MAX_VERSIONS: i64 = 20;
const DIR_MIME: &str = "httpd/unix-directory";

const INSERT_DIR: &str = include_str!("../../sql/files/insert_dir.sql");

const INSERT_FILE: &str = include_str!("../../sql/files/insert_file.sql");

pub(crate) static EXISTING: LazyLock<String> =
    LazyLock::new(|| assemble(include_str!("../../sql/files/existing_child.sql")));

const OVERWRITE: &str = include_str!("../../sql/files/overwrite.sql");

pub(crate) fn mime_for(name: &str) -> String {
    mime_guess::from_path(name)
        .first_or_octet_stream()
        .to_string()
}

pub(crate) fn require_live_dir(parent: &Held) -> Result<()> {
    if parent.node.is_dir && parent.is_reachable {
        Ok(())
    } else {
        Err(Error::ParentMissing)
    }
}

const DROP_OLDEST_VERSIONS: &str = include_str!("../../sql/files/drop_oldest_versions.sql");

pub(crate) async fn quota_error(conn: &mut PgConnection, owner_id: i64) -> Error {
    let name: Result<Option<String>> =
        sqlx::query_scalar("SELECT name FROM team_folders WHERE account_id = $1")
            .bind(owner_id)
            .fetch_optional(conn)
            .await
            .map_err(Error::from);
    match name {
        Ok(Some(name)) => Error::TeamFolderFull(name),
        _ => Error::QuotaExceeded,
    }
}

pub(crate) async fn check_quota(conn: &mut PgConnection, owner_id: i64, extra: i64) -> Result<()> {
    if extra <= 0 {
        return Ok(());
    }
    let usage = read::usage(conn, owner_id).await?;
    let Some(quota) = usage.quota else {
        return Ok(());
    };
    let committed = usage
        .used
        .saturating_add(usage.trashed)
        .saturating_add(extra);
    if committed > quota {
        return Err(quota_error(conn, owner_id).await);
    }
    let overshoot = committed.saturating_add(usage.versions) - quota;
    if overshoot > 0 {
        sqlx::query(DROP_OLDEST_VERSIONS)
            .bind(owner_id)
            .bind(overshoot)
            .execute(conn)
            .await?;
    }
    Ok(())
}

fn check_condition(condition: &Condition, existing: Option<&Node>) -> Result<()> {
    match (condition, existing) {
        (Condition::None, _) | (Condition::MustNotExist, None) => Ok(()),
        (Condition::EtagIs(etag), Some(node)) if &node.etag == etag => Ok(()),
        _ => Err(Error::Changed),
    }
}

const SET_MTIME: &str = include_str!("../../sql/files/set_mtime.sql");

impl Files {
    pub async fn set_mtime(&self, user_id: i64, node_id: i64, mtime: i64) -> Result<Entry> {
        let mut locked = self.begin_locked(user_id, &[node_id]).await?;
        let held = locked.get(node_id)?.clone();
        held.require(Permissions::UPDATE)?;
        let Some(parent_id) = held.node.parent_id.filter(|_| held.is_reachable) else {
            return Err(Error::NotFound);
        };
        self.require_unlocked(&mut locked, user_id, &[Probe::node(node_id)])
            .await?;
        sqlx::query(SET_MTIME)
            .bind(node_id)
            .bind(mtime)
            .execute(&mut *locked.tx)
            .await?;
        bump(&mut locked.tx, parent_id, 0).await?;
        let entry = read::find(&mut locked.tx, user_id, node_id).await?;
        locked.tx.commit().await?;
        Ok(entry)
    }

    pub async fn create_dir(&self, user_id: i64, parent_id: i64, name: &str) -> Result<Entry> {
        let name = validate_name(name)?;
        let name = name.as_str();
        let mut locked = self.begin_locked(user_id, &[parent_id]).await?;
        let parent = locked.get(parent_id)?;
        parent.require(Permissions::CREATE)?;
        require_live_dir(parent)?;
        let owner_id = parent.node.owner_id;
        self.require_unlocked(&mut locked, user_id, &[Probe::creating_in(parent_id)])
            .await?;
        require_depth(&mut locked.tx, parent_id, 0).await?;
        require_node_room(&mut locked.tx, owner_id, 1).await?;
        let now = unix_now();
        let id: i64 = sqlx::query_scalar(INSERT_DIR)
            .bind(owner_id)
            .bind(parent_id)
            .bind(name)
            .bind(DIR_MIME)
            .bind(now)
            .bind(user_id)
            .fetch_one(&mut *locked.tx)
            .await
            .map_err(|error| Error::from(error).or_exists(name))?;
        bump(&mut locked.tx, parent_id, 0).await?;
        let entry = read::find(&mut locked.tx, user_id, id).await?;
        locked.tx.commit().await?;
        Ok(entry)
    }

    pub async fn put(&self, user_id: i64, put: Put) -> Result<Written> {
        let written = self.try_put(user_id, &put).await;
        if written.is_err() {
            mark_dead(&self.db, &put.blob.hash).await;
        }
        written
    }

    async fn try_put(&self, user_id: i64, put: &Put) -> Result<Written> {
        let name = validate_name(&put.name)?;
        validate_checksum(put.checksum.as_deref())?;
        let mut locked = self.begin_locked(user_id, &[put.parent_id]).await?;
        let parent = locked.get(put.parent_id)?;
        parent.require(Permissions::READ)?;
        require_live_dir(parent)?;
        let (parent_bits, owner_id) = (parent.permissions(), parent.node.owner_id);
        let existing: Option<Node> = sqlx::query_as(EXISTING.as_str())
            .bind(put.parent_id)
            .bind(&name)
            .fetch_optional(&mut *locked.tx)
            .await?;
        check_condition(&put.condition, existing.as_ref())?;
        let probe = existing
            .as_ref()
            .map_or(Probe::creating_in(put.parent_id), |node| {
                Probe::node(node.id)
            });
        self.require_unlocked(&mut locked, user_id, &[probe])
            .await?;
        if existing.as_ref().is_some_and(|node| node.is_dir) {
            return Err(Error::invalid("name", "a folder with this name exists"));
        }
        let needed = if existing.is_some() {
            Permissions::UPDATE
        } else {
            Permissions::CREATE
        };
        parent_bits.require(needed)?;
        let old_size = existing.as_ref().map_or(0, |node| node.size);
        let keeps_old = existing
            .as_ref()
            .is_some_and(|node| node.blob.as_deref() != Some(put.blob.hash.as_str()));
        let extra = put.blob.size - old_size + if keeps_old { old_size } else { 0 };
        check_quota(&mut locked.tx, owner_id, extra).await?;
        if existing.is_none() {
            require_node_room(&mut locked.tx, owner_id, 1).await?;
        }
        let id = self
            .store_node(
                &mut locked.tx,
                (owner_id, user_id),
                put,
                &name,
                existing.as_ref(),
            )
            .await?;
        bump(&mut locked.tx, put.parent_id, put.blob.size - old_size).await?;
        let entry = read::find(&mut locked.tx, user_id, id).await?;
        locked.tx.commit().await?;
        Ok(Written {
            entry,
            is_created: existing.is_none(),
        })
    }

    async fn store_node(
        &self,
        conn: &mut PgConnection,
        (owner_id, actor_id): (i64, i64),
        put: &Put,
        name: &str,
        existing: Option<&Node>,
    ) -> Result<i64> {
        let now = unix_now();
        let mtime = put.mtime.unwrap_or(now);
        let mime = mime_for(name);
        let Some(old) = existing else {
            return Ok(sqlx::query_scalar(INSERT_FILE)
                .bind(owner_id)
                .bind(put.parent_id)
                .bind(name)
                .bind(put.blob.size)
                .bind(&mime)
                .bind(&put.blob.hash)
                .bind(mtime)
                .bind(now)
                .bind(&put.checksum)
                .bind(actor_id)
                .fetch_one(conn)
                .await?);
        };
        sqlx::query(OVERWRITE)
            .bind(old.id)
            .bind(&put.blob.hash)
            .bind(put.blob.size)
            .bind(&mime)
            .bind(mtime)
            .bind(MAX_VERSIONS - 1)
            .bind(&put.checksum)
            .bind(actor_id)
            .execute(conn)
            .await?;
        Ok(old.id)
    }
}
