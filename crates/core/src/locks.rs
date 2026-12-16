use std::sync::Arc;

use sqlx::{PgConnection, PgPool};

use crate::secret::{random_token, unix_now};
use crate::{Error, Result};

const CHECK: &str = include_str!("../sql/locks/check.sql");
const CONFLICTS: &str = include_str!("../sql/locks/conflicts.sql");
const INSERT: &str = include_str!("../sql/locks/insert.sql");
const REFRESH: &str = include_str!("../sql/locks/refresh.sql");
const HOLDERS: &str = include_str!("../sql/locks/holders.sql");
const APPLIES: &str = include_str!("../sql/locks/applies.sql");
const COVERING: &str = include_str!("../sql/locks/covering.sql");
const ACCESS: &str = include_str!("../sql/locks/access.sql");
const ACQUIRE_GATE: (i32, i32) = (0x6c6f_636b, 1);
const MAX_LOCKS_PER_USER: i64 = 1000;
const MAX_OWNER_INFO_BYTES: usize = 4096;
pub const MAX_TIMEOUT_SECONDS: i64 = 86_400;
pub const MAX_FOREIGN_TIMEOUT_SECONDS: i64 = 3_600;

#[derive(Clone, Debug, PartialEq, Eq, sqlx::FromRow)]
pub struct Lock {
    pub id: i64,
    pub node_id: i64,
    pub owner_id: i64,
    pub token: String,
    pub is_exclusive: bool,
    pub is_infinite: bool,
    pub owner_info: String,
    pub timeout: i64,
    pub expires_at: i64,
}

#[derive(Clone, Debug)]
pub struct NewLock {
    pub node_id: i64,
    pub is_exclusive: bool,
    pub is_infinite: bool,
    pub owner_info: String,
    pub timeout: i64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Probe {
    pub node_id: i64,
    pub is_below: bool,
    pub is_own: bool,
}

impl Probe {
    pub const fn node(node_id: i64) -> Self {
        Self {
            node_id,
            is_below: false,
            is_own: true,
        }
    }

    pub const fn tree(node_id: i64) -> Self {
        Self {
            node_id,
            is_below: true,
            is_own: true,
        }
    }

    pub const fn creating_in(parent_id: i64) -> Self {
        Self {
            node_id: parent_id,
            is_below: false,
            is_own: false,
        }
    }
}

#[derive(Clone, Debug, Default)]
pub enum Holder {
    #[default]
    Web,
    Tokens(Arc<[String]>),
}

impl Holder {
    pub fn tokens(tokens: Vec<String>) -> Self {
        Self::Tokens(tokens.into())
    }

    fn may_pass(&self, user_id: i64, lock: &Candidate) -> bool {
        let owns_file_of_someone_else = lock.node_owner == user_id && lock.owner_id != user_id;
        match self {
            Self::Web => lock.owner_id == user_id || lock.node_owner == user_id,
            Self::Tokens(held) => owns_file_of_someone_else || held.contains(&lock.token),
        }
    }
}

#[derive(sqlx::FromRow)]
struct Candidate {
    idx: i64,
    token: String,
    owner_id: i64,
    node_owner: i64,
}

#[derive(sqlx::FromRow)]
struct Holding {
    id: i64,
    token: String,
    is_holder: bool,
    is_privileged: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Unlocked {
    Released,
    NoMatch,
    Forbidden,
}

pub(crate) async fn check(
    conn: &mut PgConnection,
    user_id: i64,
    holder: &Holder,
    probes: &[Probe],
) -> Result<()> {
    let nodes: Vec<i64> = probes.iter().map(|probe| probe.node_id).collect();
    let below: Vec<bool> = probes.iter().map(|probe| probe.is_below).collect();
    let own: Vec<bool> = probes.iter().map(|probe| probe.is_own).collect();
    let found: Vec<Candidate> = sqlx::query_as(CHECK)
        .bind(&nodes)
        .bind(unix_now())
        .bind(&below)
        .bind(&own)
        .fetch_all(conn)
        .await?;
    for index in 1..=i64::try_from(probes.len()).unwrap_or(0) {
        let mut candidates = found
            .iter()
            .filter(|candidate| candidate.idx == index)
            .peekable();
        if candidates.peek().is_some()
            && !candidates.any(|candidate| holder.may_pass(user_id, candidate))
        {
            return Err(Error::Locked);
        }
    }
    Ok(())
}

fn longest_timeout(user_id: i64, file_owner: i64) -> i64 {
    if user_id == file_owner {
        MAX_TIMEOUT_SECONDS
    } else {
        MAX_FOREIGN_TIMEOUT_SECONDS
    }
}

fn new_token() -> String {
    let hex = random_token(32).to_lowercase();
    let part = |from: usize, to: usize| hex[from..to].to_owned();
    format!(
        "opaquelocktoken:{}-{}-4{}-a{}-{}",
        part(0, 8),
        part(8, 12),
        part(12, 15),
        part(15, 18),
        part(18, 30)
    )
}

#[derive(Clone)]
pub struct Locks {
    db: PgPool,
}

impl Locks {
    pub(crate) const fn new(db: PgPool) -> Self {
        Self { db }
    }

    pub async fn acquire(&self, user_id: i64, new: NewLock) -> Result<Lock> {
        if new.owner_info.len() > MAX_OWNER_INFO_BYTES {
            return Err(Error::invalid("lock", "the owner information is too long"));
        }
        let now = unix_now();
        let mut tx = self.db.begin().await?;
        sqlx::query("SELECT pg_advisory_xact_lock($1, $2)")
            .bind(ACQUIRE_GATE.0)
            .bind(ACQUIRE_GATE.1)
            .execute(&mut *tx)
            .await?;
        let file_owner: i64 = sqlx::query_scalar(ACCESS)
            .bind(user_id)
            .bind(new.node_id)
            .bind(now)
            .fetch_optional(&mut *tx)
            .await?
            .ok_or(Error::NotFound)?;
        let held: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM node_locks WHERE owner_id = $1 AND expires_at > $2",
        )
        .bind(user_id)
        .bind(now)
        .fetch_one(&mut *tx)
        .await?;
        if held >= MAX_LOCKS_PER_USER {
            return Err(Error::QuotaExceeded);
        }
        let conflicts: i64 = sqlx::query_scalar(CONFLICTS)
            .bind(new.node_id)
            .bind(now)
            .bind(new.is_exclusive)
            .bind(new.is_infinite)
            .fetch_one(&mut *tx)
            .await?;
        if conflicts > 0 {
            return Err(Error::Locked);
        }
        let lock = sqlx::query_as(INSERT)
            .bind(new.node_id)
            .bind(user_id)
            .bind(new_token())
            .bind(new.is_exclusive)
            .bind(new.is_infinite)
            .bind(&new.owner_info)
            .bind(new.timeout.clamp(1, longest_timeout(user_id, file_owner)))
            .bind(now)
            .fetch_one(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(lock)
    }

    pub async fn refresh(
        &self,
        user_id: i64,
        token: &str,
        node_id: i64,
        timeout: i64,
    ) -> Result<Option<Lock>> {
        let file_owner: Option<i64> =
            sqlx::query_scalar("SELECT owner_id FROM nodes WHERE id = $1")
                .bind(node_id)
                .fetch_optional(&self.db)
                .await?;
        let Some(file_owner) = file_owner else {
            return Ok(None);
        };
        Ok(sqlx::query_as(REFRESH)
            .bind(token)
            .bind(unix_now())
            .bind(timeout.clamp(1, longest_timeout(user_id, file_owner)))
            .bind(node_id)
            .fetch_optional(&self.db)
            .await?)
    }

    pub async fn unlock(
        &self,
        user_id: i64,
        node_id: i64,
        token: Option<&str>,
    ) -> Result<Unlocked> {
        let holdings: Vec<Holding> = sqlx::query_as(HOLDERS)
            .bind(user_id)
            .bind(unix_now())
            .bind(node_id)
            .fetch_all(&self.db)
            .await?;
        let named = holdings
            .iter()
            .find(|held| Some(held.token.as_str()) == token);
        let doomed: Vec<i64> = match named {
            Some(held) if held.is_holder || held.is_privileged => vec![held.id],
            Some(_) => return Ok(Unlocked::Forbidden),
            None if token.is_some() => return Ok(Unlocked::NoMatch),
            None => holdings
                .iter()
                .filter(|held| held.is_privileged)
                .map(|held| held.id)
                .collect(),
        };
        if doomed.is_empty() {
            return Ok(Unlocked::NoMatch);
        }
        sqlx::query("DELETE FROM node_locks WHERE id = ANY($1)")
            .bind(&doomed)
            .execute(&self.db)
            .await?;
        Ok(Unlocked::Released)
    }

    pub async fn token_applies(&self, token: &str, node_id: i64, is_own: bool) -> Result<bool> {
        Ok(sqlx::query_scalar(APPLIES)
            .bind(token)
            .bind(unix_now())
            .bind(node_id)
            .bind(is_own)
            .fetch_one(&self.db)
            .await?)
    }

    pub async fn covering(&self, target_id: i64, listed_ids: &[i64]) -> Result<Vec<Lock>> {
        let mut nodes = listed_ids.to_vec();
        nodes.push(target_id);
        Ok(sqlx::query_as(COVERING)
            .bind(target_id)
            .bind(unix_now())
            .bind(&nodes)
            .fetch_all(&self.db)
            .await?)
    }

    pub async fn require_free(
        &self,
        user_id: i64,
        holder: &Holder,
        probes: &[Probe],
    ) -> Result<()> {
        let mut conn = self.db.acquire().await?;
        check(&mut conn, user_id, holder, probes).await
    }

    pub async fn sweep(&self) -> Result<u64> {
        let removed = sqlx::query("DELETE FROM node_locks WHERE expires_at <= $1")
            .bind(unix_now())
            .execute(&self.db)
            .await?;
        Ok(removed.rows_affected())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokens_look_like_uuids() {
        let token = new_token();
        assert!(token.starts_with("opaquelocktoken:"));
        assert_eq!(token.len(), "opaquelocktoken:".len() + 36);
        assert_ne!(token, new_token());
    }

    fn candidate(owner_id: i64, node_owner: i64) -> Candidate {
        Candidate {
            idx: 1,
            token: "t".to_owned(),
            owner_id,
            node_owner,
        }
    }

    #[test]
    fn web_holders_pass_their_own_locks_and_file_owners_pass_all() {
        assert!(Holder::Web.may_pass(1, &candidate(1, 9)));
        assert!(Holder::Web.may_pass(1, &candidate(2, 1)));
        assert!(!Holder::Web.may_pass(1, &candidate(2, 9)));
    }

    #[test]
    fn token_holders_pass_theirs_and_owners_pass_other_peoples_locks_only() {
        let holder = Holder::tokens(vec!["t".to_owned()]);
        assert!(holder.may_pass(1, &candidate(2, 9)));
        assert!(!Holder::tokens(Vec::new()).may_pass(1, &candidate(2, 9)));
        assert!(Holder::tokens(Vec::new()).may_pass(1, &candidate(2, 1)));
        assert!(!Holder::tokens(Vec::new()).may_pass(1, &candidate(1, 1)));
    }

    #[test]
    fn people_who_do_not_own_the_file_get_one_hour() {
        assert_eq!(longest_timeout(1, 1), MAX_TIMEOUT_SECONDS);
        assert_eq!(longest_timeout(2, 1), MAX_FOREIGN_TIMEOUT_SECONDS);
    }
}
