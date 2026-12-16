use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use ts_rs::{Config, ExportError, TS};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct NotificationItem {
    pub id: String,
    pub source: String,
    pub kind: String,
    pub details: BTreeMap<String, String>,
    #[ts(type = "number")]
    pub at: i64,
    pub read: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct NotificationFeed {
    #[ts(type = "number")]
    pub unread: i64,
    pub items: Vec<NotificationItem>,
}

pub fn export_notification_types(config: &Config) -> Result<(), ExportError> {
    NotificationItem::export_all(config)?;
    NotificationFeed::export_all(config)?;
    Ok(())
}
