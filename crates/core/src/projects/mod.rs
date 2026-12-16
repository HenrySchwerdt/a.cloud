mod access;
mod activity;
mod board;
mod catalogue;
mod comments;
mod configure;
mod defaults;
mod filters;
mod issue_read;
mod issue_write;
mod issues;
mod links;
pub mod model;
mod notices;
mod patch;
pub mod query;
pub mod rank;
mod reminders;
mod reports;
mod roster;
mod search;
mod sprints;
mod rich;

use sqlx::PgPool;

use crate::files::Files;

pub use access::parse_key;
pub use configure::{ColumnInput, ConfigChange};
pub use roster::{NewProject, ProjectPatch};
pub use filters::{Filter, FilterShare};
pub use model::{IssuePatch, NewIssue, Role};
pub use notices::{Notice, Work};
pub use reports::{BurndownPoint, CreatedResolved, FlowPoint, Report, VelocityBar};
pub use board::{Backlog, Board};
pub use sprints::SprintStart;
pub use issue_write::MoveTo;
pub use search::{IssueHit, Page, Search};

pub const MAX_PAGE: usize = 200;
pub const MAX_RICH_BYTES: usize = 200_000;
pub const MAX_RICH_DEPTH: usize = 16;

#[derive(Clone)]
pub struct Projects {
    pub(crate) db: PgPool,
    pub(crate) files: Files,
}

impl Projects {
    pub(crate) const fn new(db: PgPool, files: Files) -> Self {
        Self { db, files }
    }
}
