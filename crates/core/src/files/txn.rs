use std::collections::HashMap;
use std::sync::{Arc, LazyLock, Mutex, PoisonError};

use tokio::sync::{Mutex as AsyncMutex, OwnedMutexGuard};

use sqlx::{PgConnection, PgPool, Postgres, Transaction};

use super::sql::assemble;
use super::{Node, Permissions};
use crate::secret::unix_now;
use crate::{Error, Result};

const LOCK_OWNERS: &str = include_str!("../../sql/files/lock_owners.sql");

static LOAD: LazyLock<String> =
    LazyLock::new(|| assemble(include_str!("../../sql/files/load_nodes.sql")));

const BUMP: &str = include_str!("../../sql/files/bump_chain.sql");

#[derive(Clone, sqlx::FromRow)]
pub(crate) struct Held {
    #[sqlx(flatten)]
    pub node: Node,
    pub bits: i32,
    pub is_reachable: bool,
    pub is_mount: bool,
}

impl Held {
    pub(crate) const fn permissions(&self) -> Permissions {
        Permissions::from_bits(self.bits)
    }

    pub(crate) fn require(&self, needed: Permissions) -> Result<()> {
        if self.bits == 0 {
            return Err(Error::NotFound);
        }
        self.permissions().require(needed)
    }
}

#[derive(Clone, Default)]
pub(crate) struct Gate {
    owners: Arc<Mutex<HashMap<i64, Arc<AsyncMutex<()>>>>>,
}

const MAX_GATES: usize = 4096;

impl Gate {
    pub(crate) async fn enter(&self, owner_ids: &[i64]) -> Vec<OwnedMutexGuard<()>> {
        let queues: Vec<Arc<AsyncMutex<()>>> = {
            let mut owners = self.owners.lock().unwrap_or_else(PoisonError::into_inner);
            if owners.len() > MAX_GATES {
                owners.retain(|_, queue| Arc::strong_count(queue) > 1);
            }
            owner_ids
                .iter()
                .map(|owner| Arc::clone(owners.entry(*owner).or_default()))
                .collect()
        };
        let mut guards = Vec::with_capacity(queues.len());
        for queue in queues {
            guards.push(queue.lock_owned().await);
        }
        guards
    }
}

pub(crate) struct Locked {
    pub tx: Transaction<'static, Postgres>,
    held: HashMap<i64, Held>,
    _turn: Vec<OwnedMutexGuard<()>>,
}

impl Locked {
    pub(crate) fn get(&self, id: i64) -> Result<&Held> {
        self.held.get(&id).ok_or(Error::NotFound)
    }
}

pub(crate) async fn begin_locked(
    db: &PgPool,
    gate: &Gate,
    user_id: i64,
    ids: &[i64],
) -> Result<Locked> {
    let owners: Vec<i64> = sqlx::query_scalar(
        "SELECT DISTINCT owner_id FROM nodes WHERE id = ANY($1) ORDER BY owner_id",
    )
    .bind(ids)
    .fetch_all(db)
    .await?;
    let turn = gate.enter(&owners).await;
    let mut tx = db.begin().await?;
    let locked: Vec<(i64, String)> = sqlx::query_as(LOCK_OWNERS)
        .bind(ids)
        .fetch_all(&mut *tx)
        .await?;
    let held: Vec<Held> = sqlx::query_as(LOAD.as_str())
        .bind(user_id)
        .bind(unix_now())
        .bind(ids)
        .fetch_all(&mut *tx)
        .await?;
    if held.iter().any(|found| {
        !locked
            .iter()
            .any(|(owner, _)| *owner == found.node.owner_id)
    }) {
        return Err(Error::Changed);
    }
    Ok(Locked {
        tx,
        held: held
            .into_iter()
            .map(|found| (found.node.id, found))
            .collect(),
        _turn: turn,
    })
}

pub(crate) async fn bump(conn: &mut PgConnection, from_node: i64, size_delta: i64) -> Result<()> {
    sqlx::query(BUMP)
        .bind(from_node)
        .bind(size_delta)
        .execute(conn)
        .await?;
    Ok(())
}

pub(crate) async fn mark_dead(db: &PgPool, hash: &str) {
    let marked = sqlx::query(
        "INSERT INTO dead_blobs (blob, dead_since) VALUES ($1, $2) ON CONFLICT (blob) DO NOTHING",
    )
    .bind(hash)
    .bind(unix_now())
    .execute(db)
    .await;
    if let Err(error) = marked {
        tracing::warn!(%error, "could not mark an unused blob as dead");
    }
}

pub(crate) async fn begin_owner(db: &PgPool, gate: &Gate, owner_id: i64) -> Result<Locked> {
    let turn = gate.enter(&[owner_id]).await;
    let mut tx = db.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock($1)::text")
        .bind(owner_id)
        .fetch_one(&mut *tx)
        .await?;
    Ok(Locked {
        tx,
        held: HashMap::new(),
        _turn: turn,
    })
}
