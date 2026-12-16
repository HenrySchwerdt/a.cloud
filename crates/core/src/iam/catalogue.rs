use super::model::Ladder;

#[derive(Debug)]
pub struct ActionDef {
    pub id: &'static str,
    pub ladder: Ladder,
    pub area: &'static str,
    pub summary: &'static str,
    pub grantable: bool,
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

pub static ACTIONS: &[ActionDef] = &[
    ActionDef {
        id: SHARE_LINK,
        ladder: Ladder::Site,
        area: "Files",
        summary: "Create links that anyone with the address can open",
        grantable: true,
    },
    ActionDef {
        id: MANAGE,
        ladder: Ladder::Site,
        area: "Admin",
        summary: "Edit rules and read the access explainer",
        grantable: false,
    },
    ActionDef {
        id: "wiki.space.view",
        ladder: Ladder::Wiki,
        area: "Wiki",
        summary: "See that a space exists and read its pages",
        grantable: true,
    },
    ActionDef {
        id: WIKI_VIEW,
        ladder: Ladder::Wiki,
        area: "Wiki",
        summary: "Read a page",
        grantable: true,
    },
    ActionDef {
        id: WIKI_COMMENT,
        ladder: Ladder::Wiki,
        area: "Wiki",
        summary: "Comment on a page",
        grantable: true,
    },
    ActionDef {
        id: WIKI_EDIT,
        ladder: Ladder::Wiki,
        area: "Wiki",
        summary: "Create, edit, move and delete pages",
        grantable: true,
    },
    ActionDef {
        id: WIKI_RESTRICT,
        ladder: Ladder::Wiki,
        area: "Wiki",
        summary: "Restrict who may view or edit a page",
        grantable: true,
    },
    ActionDef {
        id: WIKI_MANAGE,
        ladder: Ladder::Wiki,
        area: "Wiki",
        summary: "Change a space: settings, grants, archive and delete",
        grantable: true,
    },
    ActionDef {
        id: WIKI_MODERATE,
        ladder: Ladder::Wiki,
        area: "Wiki",
        summary: "Delete other people's comments",
        grantable: true,
    },
    ActionDef {
        id: PROJECT_VIEW,
        ladder: Ladder::Projects,
        area: "Projects",
        summary: "See a project and its issues",
        grantable: true,
    },
    ActionDef {
        id: PROJECT_EDIT,
        ladder: Ladder::Projects,
        area: "Projects",
        summary: "Create and change issues, comments and sprints",
        grantable: true,
    },
    ActionDef {
        id: PROJECT_ADMIN,
        ladder: Ladder::Projects,
        area: "Projects",
        summary: "Configure the project and manage its members",
        grantable: true,
    },
    ActionDef {
        id: PROJECT_MODERATE,
        ladder: Ladder::Projects,
        area: "Projects",
        summary: "Delete other people's comments",
        grantable: true,
    },
    ActionDef {
        id: "chat.room.read",
        ladder: Ladder::Chat,
        area: "Chat",
        summary: "Read a room and its history",
        grantable: true,
    },
    ActionDef {
        id: "chat.room.send",
        ladder: Ladder::Chat,
        area: "Chat",
        summary: "Write messages in a room",
        grantable: true,
    },
    ActionDef {
        id: "chat.room.moderate",
        ladder: Ladder::Chat,
        area: "Chat",
        summary: "Remove messages and manage who is in a room",
        grantable: true,
    },
    ActionDef {
        id: "calls.room.join",
        ladder: Ladder::Calls,
        area: "Calls",
        summary: "Join a call room",
        grantable: true,
    },
    ActionDef {
        id: "calls.room.host",
        ladder: Ladder::Calls,
        area: "Calls",
        summary: "Admit guests and end the call for everyone",
        grantable: true,
    },
    ActionDef {
        id: "mail.mailbox.read",
        ladder: Ladder::Mail,
        area: "Mail",
        summary: "Read a mailbox",
        grantable: true,
    },
    ActionDef {
        id: "mail.mailbox.send",
        ladder: Ladder::Mail,
        area: "Mail",
        summary: "Send mail from a mailbox",
        grantable: true,
    },
    ActionDef {
        id: "mail.mailbox.manage",
        ladder: Ladder::Mail,
        area: "Mail",
        summary: "Change a mailbox: folders, rules, delegation",
        grantable: true,
    },
];

pub static ROLES: &[RoleDef] = &[
    RoleDef {
        ladder: Ladder::Site,
        name: "user",
        level: 1,
        summary: "A signed-in account",
        actions: &[SHARE_LINK],
    },
    RoleDef {
        ladder: Ladder::Site,
        name: "admin",
        level: 2,
        summary: "An administrator of the whole cloud",
        actions: &[SHARE_LINK, MANAGE],
    },
    RoleDef {
        ladder: Ladder::Wiki,
        name: "view",
        level: 1,
        summary: "Read spaces and pages",
        actions: &["wiki.space.view", WIKI_VIEW],
    },
    RoleDef {
        ladder: Ladder::Wiki,
        name: "comment",
        level: 2,
        summary: "Read and comment",
        actions: &["wiki.space.view", WIKI_VIEW, WIKI_COMMENT],
    },
    RoleDef {
        ladder: Ladder::Wiki,
        name: "edit",
        level: 3,
        summary: "Read, comment and change pages",
        actions: &[
            "wiki.space.view",
            WIKI_VIEW,
            WIKI_COMMENT,
            WIKI_EDIT,
            WIKI_RESTRICT,
        ],
    },
    RoleDef {
        ladder: Ladder::Wiki,
        name: "admin",
        level: 4,
        summary: "Everything in the space, including its grants",
        actions: &[
            "wiki.space.view",
            WIKI_VIEW,
            WIKI_COMMENT,
            WIKI_EDIT,
            WIKI_RESTRICT,
            WIKI_MANAGE,
            WIKI_MODERATE,
        ],
    },
    RoleDef {
        ladder: Ladder::Projects,
        name: "viewer",
        level: 1,
        summary: "Read a project",
        actions: &[PROJECT_VIEW],
    },
    RoleDef {
        ladder: Ladder::Projects,
        name: "member",
        level: 2,
        summary: "Work on issues",
        actions: &[PROJECT_VIEW, PROJECT_EDIT],
    },
    RoleDef {
        ladder: Ladder::Projects,
        name: "admin",
        level: 3,
        summary: "Configure the project and its members",
        actions: &[PROJECT_VIEW, PROJECT_EDIT, PROJECT_ADMIN, PROJECT_MODERATE],
    },
    RoleDef {
        ladder: Ladder::Chat,
        name: "member",
        level: 1,
        summary: "Read and write in a room",
        actions: &["chat.room.read", "chat.room.send"],
    },
    RoleDef {
        ladder: Ladder::Chat,
        name: "moderator",
        level: 2,
        summary: "Also moderate the room",
        actions: &["chat.room.read", "chat.room.send", "chat.room.moderate"],
    },
    RoleDef {
        ladder: Ladder::Calls,
        name: "participant",
        level: 1,
        summary: "Join a call",
        actions: &["calls.room.join"],
    },
    RoleDef {
        ladder: Ladder::Calls,
        name: "host",
        level: 2,
        summary: "Also host the call",
        actions: &["calls.room.join", "calls.room.host"],
    },
    RoleDef {
        ladder: Ladder::Mail,
        name: "reader",
        level: 1,
        summary: "Read a mailbox",
        actions: &["mail.mailbox.read"],
    },
    RoleDef {
        ladder: Ladder::Mail,
        name: "sender",
        level: 2,
        summary: "Also send mail",
        actions: &["mail.mailbox.read", "mail.mailbox.send"],
    },
    RoleDef {
        ladder: Ladder::Mail,
        name: "owner",
        level: 3,
        summary: "Also change the mailbox",
        actions: &[
            "mail.mailbox.read",
            "mail.mailbox.send",
            "mail.mailbox.manage",
        ],
    },
];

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
