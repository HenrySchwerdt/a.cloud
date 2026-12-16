use acloud_core::projects::Role;
use laravel::auth::{Access, policy};

use crate::support::Account;

pub struct ProjectAccess {
    pub role: Option<Role>,
}

pub struct ProjectPolicy;

#[policy]
impl ProjectPolicy {
    pub fn view(_user: &Account, access: &ProjectAccess) -> Access {
        match access.role {
            Some(_) => Access::allow(),
            None => Access::deny_as_not_found(),
        }
    }

    pub fn edit(_user: &Account, access: &ProjectAccess) -> Access {
        match access.role {
            None => Access::deny_as_not_found(),
            Some(role) if role >= Role::Member => Access::allow(),
            Some(_) => Access::deny("Your role in this project is read-only."),
        }
    }

    pub fn administer(_user: &Account, access: &ProjectAccess) -> Access {
        match access.role {
            None => Access::deny_as_not_found(),
            Some(Role::Admin) => Access::allow(),
            Some(_) => Access::deny("Only project administrators may do this."),
        }
    }
}
