use serde_json::Value;
use sqlx::postgres::PgRow;
use sqlx::{FromRow, Row};

use super::json_column;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Membership {
    Join,
    Invite,
    Leave,
    Ban,
    Knock,
}

impl Membership {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Join => "join",
            Self::Invite => "invite",
            Self::Leave => "leave",
            Self::Ban => "ban",
            Self::Knock => "knock",
        }
    }

    pub fn parse(text: &str) -> Option<Self> {
        match text {
            "join" => Some(Self::Join),
            "invite" => Some(Self::Invite),
            "leave" => Some(Self::Leave),
            "ban" => Some(Self::Ban),
            "knock" => Some(Self::Knock),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct StoredEvent {
    pub event_id: String,
    pub room_id: String,
    pub stream_pos: i64,
    pub depth: i64,
    pub event_type: String,
    pub state_key: Option<String>,
    pub sender: String,
    pub origin_server_ts: i64,
    pub content: Value,
    pub canonical: String,
    pub prev_event: Option<String>,
    pub auth_events: Vec<String>,
    pub redacts: Option<String>,
    pub redacted_by: Option<String>,
}

pub(crate) const EVENT_COLUMNS: &str = "e.event_id, e.room_id, e.stream_pos, e.depth, e.event_type, \
     e.state_key, e.sender, e.origin_server_ts, e.content::text AS content, e.canonical, \
     e.prev_event, e.auth_events, e.redacts, e.redacted_by";

impl FromRow<'_, PgRow> for StoredEvent {
    fn from_row(row: &PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            event_id: row.try_get("event_id")?,
            room_id: row.try_get("room_id")?,
            stream_pos: row.try_get("stream_pos")?,
            depth: row.try_get("depth")?,
            event_type: row.try_get("event_type")?,
            state_key: row.try_get("state_key")?,
            sender: row.try_get("sender")?,
            origin_server_ts: row.try_get("origin_server_ts")?,
            content: json_column(row, "content")?,
            canonical: row.try_get("canonical")?,
            prev_event: row.try_get("prev_event")?,
            auth_events: row.try_get("auth_events")?,
            redacts: row.try_get("redacts")?,
            redacted_by: row.try_get("redacted_by")?,
        })
    }
}
