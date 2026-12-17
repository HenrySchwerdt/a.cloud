mod docs;
mod hub;
mod limits;
mod log;
mod presence;

use std::sync::Arc;

use serde_json::Value;
use sqlx::PgPool;
use tokio::sync::OnceCell;

use crate::files::{Entry, Files, Permissions};
use crate::{Error, Result};

pub use docs::{Checkpointing, DocState};
pub use hub::{Signal, Subscription, announce_permissions};
pub use limits::{Limits, StreamGuard};
pub use log::{NewOp, Op, Since, Submit, Submitted};
pub use presence::{Member, color_of};

pub const NOTIFY_CHANNEL: &str = "editing";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    View,
    Edit,
}

impl Role {
    pub const fn of(permissions: Permissions) -> Self {
        if permissions.allows(Permissions::UPDATE) {
            Self::Edit
        } else {
            Self::View
        }
    }

    pub const fn can_edit(self) -> bool {
        matches!(self, Self::Edit)
    }
}

pub struct Access {
    pub entry: Entry,
    pub role: Role,
}

#[derive(Clone)]
pub struct Editing {
    db: PgPool,
    files: Files,
    limits: Limits,
    hub: Arc<OnceCell<hub::Hub>>,
    buckets: limits::Buckets,
}

impl Editing {
    pub fn new(db: PgPool, files: Files) -> Self {
        Self {
            db,
            files,
            limits: Limits::default(),
            hub: Arc::default(),
            buckets: limits::Buckets::default(),
        }
    }

    #[must_use]
    pub fn with_limits(mut self, limits: Limits) -> Self {
        self.limits = limits;
        self
    }

    pub const fn limits(&self) -> &Limits {
        &self.limits
    }

    pub async fn access(&self, user_id: i64, file_id: i64) -> Result<Access> {
        let entry = self.files.find(user_id, file_id).await?;
        if entry.node.is_dir || entry.node.trashed_at.is_some() {
            return Err(Error::NotFound);
        }
        entry.permissions.require(Permissions::READ)?;
        let role = Role::of(entry.permissions);
        Ok(Access { entry, role })
    }

    pub async fn require_edit(&self, user_id: i64, file_id: i64) -> Result<Access> {
        let access = self.access(user_id, file_id).await?;
        if !access.role.can_edit() {
            return Err(Error::Forbidden);
        }
        Ok(access)
    }
}

pub fn params_depth(value: &Value) -> usize {
    match value {
        Value::Array(items) => 1 + items.iter().map(params_depth).max().unwrap_or(0),
        Value::Object(map) => 1 + map.values().map(params_depth).max().unwrap_or(0),
        _ => 0,
    }
}
