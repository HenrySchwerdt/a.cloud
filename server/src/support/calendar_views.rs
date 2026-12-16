use acloud_api as api;
use acloud_core::calendar::{CalendarEntry, Changed, Range};
use acloud_core::collections::{Collection, Role};
use serde::Serialize;
use serde::de::DeserializeOwned;

use crate::http::{Failure, Result};

const DEFAULT_COLOR: &str = "#1a73e8";

pub fn convert<From: Serialize, To: DeserializeOwned>(value: &From) -> Result<To> {
    serde_json::to_value(value)
        .and_then(serde_json::from_value)
        .map_err(|error| laravel::Error::new(500, error).into())
}

pub fn parse_body<T: DeserializeOwned>(bytes: &[u8]) -> Result<T> {
    serde_json::from_slice(bytes)
        .map_err(|error| Failure::invalid("body", format!("invalid:{error}")))
}

fn rights(role: Role) -> api::CalendarRights {
    api::CalendarRights {
        may_read_free_busy: true,
        may_read_items: role.sees_details(),
        may_write_all: role.can_write(),
        may_write_own: role.can_write(),
        may_update_private: role == Role::Owner,
        may_rsvp: role.sees_details(),
        may_admin: role.can_manage(),
        may_delete: role == Role::Owner,
    }
}

fn shown_name(collection: &Collection, owner: Option<&str>) -> String {
    let name = if collection.display_name.is_empty() {
        collection.uri.clone()
    } else {
        collection.display_name.clone()
    };
    match owner {
        Some(owner) if !owner.is_empty() => format!("{name} ({owner})"),
        _ => name,
    }
}

fn view_of(
    collection: &Collection,
    id: String,
    role: Role,
    owner: Option<&str>,
) -> api::CalendarView {
    api::CalendarView {
        id,
        name: shown_name(collection, owner),
        color: if collection.color.is_empty() {
            DEFAULT_COLOR.to_owned()
        } else {
            collection.color.clone()
        },
        kind: if owner.is_some() {
            api::CalendarKind::Person
        } else {
            api::CalendarKind::Personal
        },
        rights: rights(role),
        is_default: collection.is_default && owner.is_none(),
        owner: owner.map(str::to_owned),
        time_zone: Some(collection.timezone.clone()).filter(|zone| !zone.is_empty()),
    }
}

pub fn calendar(entry: &CalendarEntry) -> api::CalendarView {
    let owner = entry
        .owner_display_name
        .as_deref()
        .or(entry.owner_name.as_deref());
    view_of(&entry.collection, entry.home_uri.clone(), entry.role, owner)
}

pub fn owned(collection: &Collection) -> api::CalendarView {
    view_of(collection, collection.uri.clone(), Role::Owner, None)
}

pub fn range(found: &Range, from_ms: i64, to_ms: i64) -> Result<api::EventRange> {
    Ok(api::EventRange {
        from_ms,
        to_ms,
        events: convert(&found.events)?,
        occurrences: convert(&found.occurrences)?,
        is_truncated: found.is_truncated,
        truncated_events: found.truncated_events.clone(),
    })
}

pub fn changes(found: &Changed) -> Result<api::EventChanges> {
    let changes = found
        .changes
        .iter()
        .map(|change| {
            Ok(api::EventChange {
                id: change.id.clone(),
                after: change.after.as_ref().map(convert).transpose()?,
            })
        })
        .collect::<Result<Vec<_>>>()?;
    Ok(api::EventChanges {
        change_id: found.change_id.clone(),
        changes,
        not_notified: found.not_notified.clone(),
    })
}
