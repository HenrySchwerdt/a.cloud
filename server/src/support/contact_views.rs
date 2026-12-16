use acloud_api as api;
use acloud_core::collections::Collection;
use acloud_core::contacts::{Changed, Listing};

use crate::http::Result;
use crate::support::calendar_views::convert;

pub fn book(collection: &Collection) -> api::AddressBookView {
    api::AddressBookView {
        id: collection.uri.clone(),
        name: if collection.display_name.is_empty() {
            collection.uri.clone()
        } else {
            collection.display_name.clone()
        },
        is_default: collection.is_default,
    }
}

pub fn list(found: &Listing) -> Result<api::ContactList> {
    Ok(api::ContactList {
        contacts: convert(&found.contacts)?,
        labels: convert(&found.labels)?,
        total: found.total,
        is_truncated: found.is_truncated,
    })
}

pub fn changes(found: &Changed) -> Result<api::ContactChanges> {
    let changes = found
        .changes
        .iter()
        .map(|change| {
            Ok(api::ContactChange {
                id: change.id.clone(),
                after: change.after.as_ref().map(convert).transpose()?,
            })
        })
        .collect::<Result<Vec<_>>>()?;
    Ok(api::ContactChanges {
        change_id: found.change_id.clone(),
        changes,
    })
}
