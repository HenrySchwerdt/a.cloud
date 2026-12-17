mod actions;
mod roles;

use super::model::Ladder;

pub use actions::ACTIONS;
pub use roles::ROLES;

#[derive(Debug)]
pub struct ActionDef {
    pub id: &'static str,
    pub ladder: Ladder,
    pub area: &'static str,
    pub summary: &'static str,
    pub grantable: bool,
    pub bit: i32,
}

#[derive(Debug)]
pub struct RoleDef {
    pub ladder: Ladder,
    pub name: &'static str,
    pub level: i32,
    pub summary: &'static str,
    pub actions: &'static [&'static str],
}

pub const SHARE_LINK: &str = "files.share.link";
pub const MANAGE: &str = "iam.manage";
pub const NODE_READ: &str = "files.node.read";
pub const NODE_UPDATE: &str = "files.node.update";
pub const NODE_CREATE: &str = "files.node.create";
pub const NODE_DELETE: &str = "files.node.delete";
pub const NODE_SHARE: &str = "files.node.share";
pub const ITEMS_READ: &str = "collections.items.read";
pub const ITEMS_WRITE: &str = "collections.items.write";
pub const SHARING_MANAGE: &str = "collections.sharing.manage";
pub const WIKI_VIEW: &str = "wiki.page.view";
pub const WIKI_COMMENT: &str = "wiki.page.comment";
pub const WIKI_EDIT: &str = "wiki.page.edit";
pub const WIKI_RESTRICT: &str = "wiki.page.restrict";
pub const WIKI_MANAGE: &str = "wiki.space.manage";
pub const WIKI_MODERATE: &str = "wiki.comment.moderate";
pub const PROJECT_MODERATE: &str = "projects.comment.moderate";
pub const PROJECT_VIEW: &str = "projects.project.view";
pub const PROJECT_EDIT: &str = "projects.issue.edit";
pub const PROJECT_ADMIN: &str = "projects.project.administer";

pub fn action(id: &str) -> Option<&'static ActionDef> {
    ACTIONS.iter().find(|action| action.id == id)
}

pub fn role(ladder: Ladder, name: &str) -> Option<&'static RoleDef> {
    ROLES
        .iter()
        .find(|role| role.ladder == ladder && role.name == name)
}

pub fn role_at(ladder: Ladder, level: i32) -> Option<&'static RoleDef> {
    ROLES
        .iter()
        .find(|role| role.ladder == ladder && role.level == level)
}

pub fn roles_of(ladder: Ladder) -> impl Iterator<Item = &'static RoleDef> {
    ROLES.iter().filter(move |role| role.ladder == ladder)
}
