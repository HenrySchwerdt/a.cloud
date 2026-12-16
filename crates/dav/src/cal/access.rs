use acloud_core::calendar::{Visibility, mask_text, visibility};
use acloud_core::collections::{Head, Kind, Object, Role, split_home_uri};

use super::kind_of;
use crate::error::DavError;
use crate::state::Call;

#[derive(Clone, Debug)]
pub(crate) struct Resolved {
    pub owner: i64,
    pub uri: String,
    pub role: Role,
    pub owner_name: Option<String>,
    pub kind: Kind,
}

pub(crate) async fn resolve(call: &Call, home: &str) -> Result<Resolved, DavError> {
    let kind = kind_of(call);
    let access = call
        .cloud()
        .collections
        .access(call.user_id(), kind, home)
        .await?;
    if access.role == Role::Busy {
        return Err(DavError::not_found());
    }
    Ok(Resolved {
        owner: access.owner_id,
        uri: access.collection.uri,
        role: access.role,
        owner_name: split_home_uri(home).map(|(_, name)| name.to_owned()),
        kind,
    })
}

impl Resolved {
    pub(crate) fn require_write(&self) -> Result<(), DavError> {
        if self.role.can_write() {
            Ok(())
        } else {
            Err(DavError::forbidden(
                "This calendar or address book is shared read-only",
            ))
        }
    }

    pub(crate) fn is_shared(&self) -> bool {
        self.owner_name.is_some()
    }

    fn rule(&self, class: &str) -> Visibility {
        if self.kind == Kind::Calendar {
            visibility(self.role, class)
        } else {
            Visibility::Full
        }
    }

    pub(crate) fn objects(&self, list: Vec<Object>) -> Vec<Object> {
        list.into_iter()
            .filter_map(|object| self.object(object).ok())
            .collect()
    }

    pub(crate) fn object(&self, mut object: Object) -> Result<Object, DavError> {
        match self.rule(&object.class) {
            Visibility::Full => Ok(object),
            Visibility::Hidden => Err(DavError::not_found()),
            Visibility::Masked => {
                object.data = mask_text(&object.data).map_err(DavError::from)?;
                object.size = i32::try_from(object.data.len()).unwrap_or(i32::MAX);
                Ok(object)
            }
        }
    }

    pub(crate) fn heads(&self, list: Vec<Head>) -> Vec<Head> {
        list.into_iter()
            .filter(|head| self.rule(&head.class) != Visibility::Hidden)
            .collect()
    }

    pub(crate) fn require_full(&self, object: &Object) -> Result<(), DavError> {
        match self.rule(&object.class) {
            Visibility::Full => Ok(()),
            Visibility::Hidden => Err(DavError::not_found()),
            Visibility::Masked => Err(DavError::forbidden(
                "This object is only shared as busy time",
            )),
        }
    }
}
