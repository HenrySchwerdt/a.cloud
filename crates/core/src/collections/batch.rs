use sqlx::{PgPool, Postgres, Transaction};

use super::objects::{Object, prepare, record};
use super::{Collection, Collections, Kind, MAX_OBJECTS, Role};
use crate::files::Condition;
use crate::secret::{fresh_etag, random_token, unix_now};
use crate::{Error, Result};

pub const UNDO_KEEP_SECONDS: i64 = 24 * 3600;
pub const UNDO_KEEP_PER_PERSON: i64 = 200;

const LOCK_ALL: &str = include_str!("../../sql/collections/lock_pair.sql");
const OBJECT: &str = include_str!("../../sql/collections/object.sql");
const BY_UID: &str = include_str!("../../sql/collections/by_uid.sql");
const UPSERT: &str = include_str!("../../sql/collections/upsert.sql");
const REMOVE: &str = include_str!("../../sql/collections/delete_object.sql");
const OBJECT_COUNT: &str = include_str!("../../sql/collections/object_count.sql");
const CHANGE_INSERT: &str = include_str!("../../sql/collections/change_insert.sql");
const CHANGE_ITEM: &str = include_str!("../../sql/collections/change_item_insert.sql");
const CHANGE_FIND: &str = include_str!("../../sql/collections/change_find.sql");
const CHANGE_ITEMS: &str = include_str!("../../sql/collections/change_items.sql");
const CHANGE_DELETE: &str = include_str!("../../sql/collections/change_delete.sql");
const CHANGE_TRIM: &str = include_str!("../../sql/collections/change_trim.sql");
const CHANGE_EXPIRE: &str = include_str!("../../sql/collections/change_expire.sql");

#[derive(Clone, Debug)]
pub enum Action {
    Put { data: String, condition: Condition },
    Remove { if_match: Option<String> },
}

#[derive(Clone, Debug)]
pub struct Op {
    pub calendar: String,
    pub uri: String,
    pub action: Action,
}

#[derive(Clone, Debug)]
pub struct Done {
    pub calendar: String,
    pub uri: String,
    pub before: Option<String>,
    pub after: Option<Object>,
}

#[derive(Clone, Debug)]
pub struct Batch {
    pub token: String,
    pub owner_id: i64,
    pub done: Vec<Done>,
}

#[derive(sqlx::FromRow)]
struct Item {
    calendar: String,
    kind: String,
    owner_id: i64,
    collection_id: i64,
    uri: String,
    before_data: Option<String>,
    after_etag: Option<String>,
}

pub(super) async fn fetch(
    tx: &mut Transaction<'_, Postgres>,
    collection: i64,
    uri: &str,
) -> Result<Option<Object>> {
    Ok(sqlx::query_as(OBJECT)
        .bind(collection)
        .bind(uri)
        .fetch_optional(&mut **tx)
        .await?)
}

fn check_condition(condition: &Condition, existing: Option<&Object>) -> Result<()> {
    match (condition, existing) {
        (Condition::None, _) | (Condition::MustNotExist, None) => Ok(()),
        (Condition::EtagIs(etag), Some(object)) if &object.etag == etag => Ok(()),
        _ => Err(Error::Changed),
    }
}

pub(super) async fn write_in(
    tx: &mut Transaction<'_, Postgres>,
    collection: &Collection,
    kind: Kind,
    uri: &str,
    data: &str,
    condition: &Condition,
) -> Result<(Option<Object>, Object)> {
    super::validate_uri(uri)?;
    let prepared = prepare(kind, data)?;
    let existing = fetch(tx, collection.id, uri).await?;
    check_condition(condition, existing.as_ref())?;
    let clash: Option<String> = sqlx::query_scalar(BY_UID)
        .bind(collection.id)
        .bind(&prepared.uid)
        .bind(uri)
        .fetch_optional(&mut **tx)
        .await?;
    if clash.is_some() {
        return Err(Error::AlreadyExists(prepared.uid));
    }
    if existing.is_none() {
        let count: i64 = sqlx::query_scalar(OBJECT_COUNT)
            .bind(collection.id)
            .fetch_one(&mut **tx)
            .await?;
        if count >= MAX_OBJECTS {
            return Err(Error::QuotaExceeded);
        }
    }
    let object: Object = sqlx::query_as(UPSERT)
        .bind(collection.id)
        .bind(uri)
        .bind(&prepared.uid)
        .bind(fresh_etag())
        .bind(data)
        .bind(i32::try_from(data.len()).unwrap_or(i32::MAX))
        .bind(&prepared.component)
        .bind(prepared.first_start)
        .bind(prepared.last_end)
        .bind(prepared.is_recurring)
        .bind(&prepared.search_text)
        .bind(unix_now())
        .bind(&prepared.class)
        .fetch_one(&mut **tx)
        .await?;
    record(tx, collection.id, uri, false).await?;
    Ok((existing, object))
}

pub(super) async fn remove_in(
    tx: &mut Transaction<'_, Postgres>,
    collection: &Collection,
    uri: &str,
    if_match: Option<&str>,
) -> Result<Object> {
    let existing = fetch(tx, collection.id, uri)
        .await?
        .ok_or(Error::NotFound)?;
    if if_match.is_some_and(|etag| etag != existing.etag) {
        return Err(Error::Changed);
    }
    sqlx::query(REMOVE)
        .bind(collection.id)
        .bind(uri)
        .execute(&mut **tx)
        .await?;
    record(tx, collection.id, uri, true).await?;
    Ok(existing)
}

async fn lock_all(
    tx: &mut Transaction<'_, Postgres>,
    user: i64,
    kind: Kind,
    uris: &[String],
) -> Result<Vec<Collection>> {
    let found: Vec<Collection> = sqlx::query_as(LOCK_ALL)
        .bind(user)
        .bind(kind.as_str())
        .bind(uris)
        .fetch_all(&mut **tx)
        .await?;
    let missing = uris
        .iter()
        .any(|uri| !found.iter().any(|collection| &collection.uri == uri));
    if missing {
        Err(Error::NotFound)
    } else {
        Ok(found)
    }
}

fn collection_of<'a>(all: &'a [Collection], uri: &str) -> Result<&'a Collection> {
    all.iter()
        .find(|collection| collection.uri == uri)
        .ok_or(Error::NotFound)
}

async fn run(
    tx: &mut Transaction<'_, Postgres>,
    kind: Kind,
    all: &[Collection],
    ops: &[Op],
) -> Result<Vec<Done>> {
    let mut done = Vec::with_capacity(ops.len());
    for op in ops {
        let collection = collection_of(all, &op.calendar)?;
        let entry = match &op.action {
            Action::Put { data, condition } => {
                let (before, after) =
                    write_in(tx, collection, kind, &op.uri, data, condition).await?;
                Done {
                    calendar: op.calendar.clone(),
                    uri: op.uri.clone(),
                    before: before.map(|object| object.data),
                    after: Some(after),
                }
            }
            Action::Remove { if_match } => {
                let before = remove_in(tx, collection, &op.uri, if_match.as_deref()).await?;
                Done {
                    calendar: op.calendar.clone(),
                    uri: op.uri.clone(),
                    before: Some(before.data),
                    after: None,
                }
            }
        };
        done.push(entry);
    }
    Ok(done)
}

async fn remember(
    tx: &mut Transaction<'_, Postgres>,
    user: i64,
    all: &[Collection],
    done: &[Done],
) -> Result<String> {
    let token = random_token(32).to_lowercase();
    let id: i64 = sqlx::query_scalar(CHANGE_INSERT)
        .bind(&token)
        .bind(user)
        .bind(unix_now())
        .fetch_one(&mut **tx)
        .await?;
    for entry in done {
        let collection = collection_of(all, &entry.calendar)?;
        sqlx::query(CHANGE_ITEM)
            .bind(id)
            .bind(collection.id)
            .bind(&entry.uri)
            .bind(entry.before.as_deref())
            .bind(entry.after.as_ref().map(|object| object.etag.as_str()))
            .execute(&mut **tx)
            .await?;
    }
    sqlx::query(CHANGE_TRIM)
        .bind(user)
        .bind(UNDO_KEEP_PER_PERSON)
        .execute(&mut **tx)
        .await?;
    Ok(token)
}

async fn plan_undo(
    tx: &mut Transaction<'_, Postgres>,
    all: &[Collection],
    items: &[Item],
) -> Result<Vec<Op>> {
    let mut ops = Vec::with_capacity(items.len());
    for item in items {
        let collection = collection_of(all, &item.calendar)?;
        let current = fetch(tx, collection.id, &item.uri).await?;
        let unchanged = match (&item.after_etag, &current) {
            (Some(etag), Some(object)) => &object.etag == etag,
            (None, None) => true,
            _ => false,
        };
        if !unchanged {
            return Err(Error::Changed);
        }
        let action = match &item.before_data {
            Some(data) => Action::Put {
                data: data.clone(),
                condition: Condition::None,
            },
            None => Action::Remove { if_match: None },
        };
        ops.push(Op {
            calendar: item.calendar.clone(),
            uri: item.uri.clone(),
            action,
        });
    }
    Ok(ops)
}

impl Collections {
    pub async fn apply(&self, actor: i64, owner: i64, kind: Kind, ops: &[Op]) -> Result<Batch> {
        let mut names: Vec<String> = ops.iter().map(|op| op.calendar.clone()).collect();
        names.sort();
        names.dedup();
        for name in &names {
            self.ensure_if_default(owner, kind, name).await?;
        }
        let mut tx = self.pool().begin().await?;
        let all = lock_all(&mut tx, owner, kind, &names).await?;
        let done = run(&mut tx, kind, &all, ops).await?;
        let token = remember(&mut tx, actor, &all, &done).await?;
        tx.commit().await?;
        Ok(Batch {
            token,
            owner_id: owner,
            done,
        })
    }

    pub async fn deliver(&self, owner: i64, kind: Kind, ops: &[Op]) -> Result<Vec<Done>> {
        let mut names: Vec<String> = ops.iter().map(|op| op.calendar.clone()).collect();
        names.sort();
        names.dedup();
        for name in &names {
            self.ensure_if_default(owner, kind, name).await?;
        }
        let mut tx = self.pool().begin().await?;
        let all = lock_all(&mut tx, owner, kind, &names).await?;
        let done = run(&mut tx, kind, &all, ops).await?;
        tx.commit().await?;
        Ok(done)
    }

    pub async fn undo(&self, user: i64, token: &str) -> Result<Batch> {
        let mut tx = self.pool().begin().await?;
        let id: i64 = sqlx::query_scalar(CHANGE_FIND)
            .bind(token)
            .bind(user)
            .fetch_optional(&mut *tx)
            .await?
            .ok_or(Error::NotFound)?;
        let items: Vec<Item> = sqlx::query_as(CHANGE_ITEMS)
            .bind(id)
            .fetch_all(&mut *tx)
            .await?;
        let mut names: Vec<String> = items.iter().map(|item| item.calendar.clone()).collect();
        names.sort();
        names.dedup();
        let kind = items
            .first()
            .map_or(Kind::Calendar, |item| Kind::parse(&item.kind));
        let owner = items.first().map_or(user, |item| item.owner_id);
        if owner != user {
            let allowed = self.role_allows_write(&items, user).await?;
            if !allowed {
                return Err(Error::NotFound);
            }
        }
        let all = lock_all(&mut tx, owner, kind, &names)
            .await
            .map_err(|error| match error {
                Error::NotFound => Error::Changed,
                other => other,
            })?;
        let ops = plan_undo(&mut tx, &all, &items).await?;
        let done = run(&mut tx, kind, &all, &ops)
            .await
            .map_err(|error| match error {
                Error::AlreadyExists(_) => Error::Changed,
                other => other,
            })?;
        sqlx::query(CHANGE_DELETE)
            .bind(id)
            .execute(&mut *tx)
            .await?;
        let fresh = remember(&mut tx, user, &all, &done).await?;
        tx.commit().await?;
        Ok(Batch {
            token: fresh,
            owner_id: owner,
            done,
        })
    }

    async fn role_allows_write(&self, items: &[Item], user: i64) -> Result<bool> {
        for item in items {
            let role = self.role_on_collection(item.collection_id, user).await?;
            let Some(role) = role else {
                return Ok(false);
            };
            if !self.may_write(item.collection_id, user, role).await? {
                return Ok(false);
            }
        }
        Ok(true)
    }

    async fn may_write(&self, collection: i64, user: i64, role: Role) -> Result<bool> {
        Ok(self.grants(user, collection, role).await?.write)
    }

    pub async fn prune_undo(&self) -> Result<u64> {
        prune(self.pool()).await
    }
}

async fn prune(db: &PgPool) -> Result<u64> {
    let removed = sqlx::query(CHANGE_EXPIRE)
        .bind(unix_now() - UNDO_KEEP_SECONDS)
        .execute(db)
        .await?;
    Ok(removed.rows_affected())
}
