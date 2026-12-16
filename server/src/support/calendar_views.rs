use acloud_api as api;
use acloud_core::calendar::{Changed, Range};
use acloud_core::collections::Collection;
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

pub fn calendar(collection: &Collection) -> api::CalendarView {
    api::CalendarView {
        id: collection.uri.clone(),
        name: if collection.display_name.is_empty() {
            collection.uri.clone()
        } else {
            collection.display_name.clone()
        },
        color: if collection.color.is_empty() {
            DEFAULT_COLOR.to_owned()
        } else {
            collection.color.clone()
        },
        kind: api::CalendarKind::Personal,
        rights: api::CalendarRights {
            may_read_free_busy: true,
            may_read_items: true,
            may_write_all: true,
            may_write_own: true,
            may_update_private: true,
            may_rsvp: true,
            may_admin: true,
            may_delete: !collection.is_default,
        },
        is_default: collection.is_default,
        owner: None,
        time_zone: Some(collection.timezone.clone()).filter(|zone| !zone.is_empty()),
    }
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
    })
}
