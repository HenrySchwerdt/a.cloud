mod access;
mod attachments;
mod comments;
mod content;
mod copy;
mod export;
mod model;
mod pages;
mod restrictions;
mod search;
mod social;
mod spaces;
mod spaces_read;
mod starter_pages;
mod templates;
mod templates_data;
mod text;
mod tree;
mod versions;

use std::sync::Arc;

use sqlx::PgPool;

use crate::blobs::Blobs;
use crate::identity::Notices;

pub use attachments::{MAX_ATTACHMENT_BYTES, is_inline_image};
pub use export::{ExportPage, MAX_EXPORT_PAGES};
pub use model::{
    Attachment, Comment, DraftState, GrantView, Grantee, Hit, HitFilter, NewComment, PageNode,
    PageView, PersonRef, Reaction, RecentPage, Restriction, RestrictionSet, Role, Space,
    SpaceFields, SpaceStarter, Template, TemplateInfo, TrashEntry, VersionInfo, VersionView,
};
pub use text::{Extract, blank_document, extract};

use crate::iam::Iam;

#[derive(Clone)]
pub struct Wiki {
    pub(crate) db: PgPool,
    pub(crate) notices: Notices,
    pub(crate) iam: Iam,
    pub(crate) blobs: Arc<Blobs>,
}

impl Wiki {
    pub(crate) const fn new(db: PgPool, notices: Notices, iam: Iam, blobs: Arc<Blobs>) -> Self {
        Self {
            db,
            notices,
            iam,
            blobs,
        }
    }
}
