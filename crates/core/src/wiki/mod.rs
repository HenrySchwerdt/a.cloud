mod access;
mod comments;
mod content;
mod copy;
mod model;
mod pages;
mod restrictions;
mod search;
mod social;
mod spaces;
mod spaces_read;
mod templates;
mod templates_data;
mod text;
mod tree;
mod versions;

use sqlx::PgPool;

use crate::identity::Notices;

pub use model::{
    Comment, DraftState, GrantView, Grantee, Hit, HitFilter, NewComment,
    PageNode, PageView, PersonRef, Reaction, RecentPage, Restriction, RestrictionSet, Role, Space,
    SpaceFields, SpaceStarter, Template, TemplateInfo, TrashEntry, VersionInfo, VersionView,
};
pub use text::{blank_document, extract, Extract};

#[derive(Clone)]
pub struct Wiki {
    pub(crate) db: PgPool,
    pub(crate) notices: Notices,
}

impl Wiki {
    pub(crate) const fn new(db: PgPool, notices: Notices) -> Self {
        Self { db, notices }
    }
}
