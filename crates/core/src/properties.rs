use sqlx::PgPool;

use crate::secret::unix_now;
use crate::{Error, Result};

const LIST: &str = include_str!("../sql/properties/list.sql");
const ACCESS: &str = include_str!("../sql/properties/access.sql");
const SET: &str = include_str!("../sql/properties/set.sql");
const REMOVE: &str = include_str!("../sql/properties/remove.sql");
const COUNT: &str = "SELECT count(*) FROM node_properties WHERE user_id = $1 AND node_id = $2";
const LOCK_NAMESPACE: i64 = 0x7072_6f70;
pub const MAX_PROPERTIES_PER_NODE: i64 = 100;
pub const MAX_VALUE_BYTES: usize = 64 * 1024;
pub const MAX_NAME_BYTES: usize = 255;
pub const MAX_NAMESPACE_BYTES: usize = 1024;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DeadProperty {
    pub namespace: String,
    pub name: String,
    pub value: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PropertyChange {
    Set(DeadProperty),
    Remove { namespace: String, name: String },
}

#[derive(Clone)]
pub struct Properties {
    db: PgPool,
}

fn validate(property: &DeadProperty) -> Result<()> {
    if property.name.is_empty() || property.name.len() > MAX_NAME_BYTES {
        return Err(Error::invalid("property", "use a name of 1 to 255 bytes"));
    }
    if property.namespace.len() > MAX_NAMESPACE_BYTES {
        return Err(Error::invalid("property", "the namespace is too long"));
    }
    if property.value.len() > MAX_VALUE_BYTES {
        return Err(Error::QuotaExceeded);
    }
    Ok(())
}

impl Properties {
    pub(crate) const fn new(db: PgPool) -> Self {
        Self { db }
    }

    pub async fn for_nodes(
        &self,
        user_id: i64,
        node_ids: &[i64],
    ) -> Result<Vec<(i64, DeadProperty)>> {
        let rows: Vec<(i64, String, String, String)> = sqlx::query_as(LIST)
            .bind(user_id)
            .bind(node_ids)
            .fetch_all(&self.db)
            .await?;
        Ok(rows
            .into_iter()
            .map(|(node_id, namespace, name, value)| {
                (
                    node_id,
                    DeadProperty {
                        namespace,
                        name,
                        value,
                    },
                )
            })
            .collect())
    }

    pub async fn apply(
        &self,
        user_id: i64,
        node_id: i64,
        changes: &[PropertyChange],
    ) -> Result<()> {
        for change in changes {
            if let PropertyChange::Set(property) = change {
                validate(property)?;
            }
        }
        let mut tx = self.db.begin().await?;
        sqlx::query("SELECT pg_advisory_xact_lock($1, $2)")
            .bind(i32::try_from(LOCK_NAMESPACE).unwrap_or(0))
            .bind(i32::try_from(node_id % i64::from(i32::MAX)).unwrap_or(0))
            .execute(&mut *tx)
            .await?;
        let reachable: i64 = sqlx::query_scalar(ACCESS)
            .bind(user_id)
            .bind(node_id)
            .bind(unix_now())
            .fetch_one(&mut *tx)
            .await?;
        if reachable == 0 {
            return Err(Error::NotFound);
        }
        for change in changes {
            match change {
                PropertyChange::Set(property) => {
                    sqlx::query(SET)
                        .bind(user_id)
                        .bind(node_id)
                        .bind(&property.namespace)
                        .bind(&property.name)
                        .bind(&property.value)
                        .execute(&mut *tx)
                        .await?;
                }
                PropertyChange::Remove { namespace, name } => {
                    sqlx::query(REMOVE)
                        .bind(user_id)
                        .bind(node_id)
                        .bind(namespace)
                        .bind(name)
                        .execute(&mut *tx)
                        .await?;
                }
            }
        }
        let count: i64 = sqlx::query_scalar(COUNT)
            .bind(user_id)
            .bind(node_id)
            .fetch_one(&mut *tx)
            .await?;
        if count > MAX_PROPERTIES_PER_NODE {
            return Err(Error::QuotaExceeded);
        }
        tx.commit().await?;
        Ok(())
    }
}
