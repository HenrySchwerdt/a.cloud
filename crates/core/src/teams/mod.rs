mod read;
mod write;

use sqlx::PgPool;

use crate::files::Files;

pub const VIEWER: i32 = 1;
pub const EDITOR: i32 = 15;
pub const MANAGER: i32 = 31;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    Viewer,
    Editor,
    Manager,
    Custom,
}

impl Role {
    pub const fn of(permissions: i32) -> Self {
        match permissions {
            VIEWER => Self::Viewer,
            EDITOR => Self::Editor,
            MANAGER => Self::Manager,
            _ => Self::Custom,
        }
    }

    pub const fn permissions(self) -> Option<i32> {
        match self {
            Self::Viewer => Some(VIEWER),
            Self::Editor => Some(EDITOR),
            Self::Manager => Some(MANAGER),
            Self::Custom => None,
        }
    }

    pub const fn name(self) -> &'static str {
        match self {
            Self::Viewer => "viewer",
            Self::Editor => "editor",
            Self::Manager => "manager",
            Self::Custom => "custom",
        }
    }

    pub fn parse(name: &str) -> Option<Self> {
        [Self::Viewer, Self::Editor, Self::Manager]
            .into_iter()
            .find(|role| role.name() == name)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, sqlx::FromRow)]
pub struct TeamGroup {
    pub group_id: i64,
    pub name: String,
    pub permissions: i32,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TeamFolder {
    pub id: i64,
    pub name: String,
    pub node_id: i64,
    pub account_id: i64,
    pub quota_bytes: Option<i64>,
    pub used: i64,
    pub trashed: i64,
    pub created_at: i64,
    pub deleted_at: Option<i64>,
    pub groups: Vec<TeamGroup>,
}

#[derive(Clone)]
pub struct Teams {
    db: PgPool,
    files: Files,
}

impl Teams {
    pub(crate) const fn new(db: PgPool, files: Files) -> Self {
        Self { db, files }
    }
}
