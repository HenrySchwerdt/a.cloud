use std::collections::BTreeSet;

use serde_json::{Value, json};

use super::conn::Conn;
use crate::error::ApiResult;
use crate::extract::Session;
use crate::state::Matrix;
use crate::sync::pieces;
use crate::sync::positions::Positions;

pub struct Outcome {
    pub body: Value,
    pub quiet: bool,
    pub to_device: i64,
}

fn enabled(conn: &Conn, name: &str) -> bool {
    conn.extensions
        .get(name)
        .and_then(|found| found.get("enabled"))
        .and_then(Value::as_bool)
        .unwrap_or(false)
}

pub async fn run(
    matrix: &Matrix,
    session: &Session,
    conn: &Conn,
    since: Option<Positions>,
    current_events: i64,
    rooms: &BTreeSet<String>,
) -> ApiResult<Outcome> {
    let mut body = serde_json::Map::new();
    let mut quiet = true;
    let mut to_device_pos = since.map_or(0, |found| found.to_device);
    if enabled(conn, "to_device") {
        let from = conn
            .extensions
            .get("to_device")
            .and_then(|found| found.get("since"))
            .and_then(Value::as_str)
            .and_then(|text| text.parse::<i64>().ok())
            .unwrap_or(to_device_pos);
        let (events, last) = pieces::to_device(matrix, session, from).await?;
        quiet &= events.is_empty();
        to_device_pos = last;
        body.insert("to_device".to_owned(), json!({ "next_batch": last.to_string(), "events": events }));
    }
    if enabled(conn, "e2ee") {
        let current_dl = matrix.cloud.chat.max_device_list_pos().await?;
        let changed = match since {
            Some(found) => pieces::device_lists(matrix, session, found.device_lists, current_dl).await?,
            None => Vec::new(),
        };
        let (counts, fallback) = pieces::key_counts(matrix, session).await?;
        quiet &= changed.is_empty();
        body.insert("e2ee".to_owned(), json!({
            "device_lists": { "changed": changed, "left": [] },
            "device_one_time_keys_count": counts,
            "device_unused_fallback_key_types": fallback,
        }));
    }
    let eph_since = since.map_or(0, |found| found.ephemeral);
    if enabled(conn, "account_data") {
        let account = pieces::account_events(matrix, session, eph_since).await?;
        quiet &= account.global.is_empty() && account.rooms.is_empty();
        body.insert("account_data".to_owned(), json!({ "global": account.global, "rooms": account.rooms }));
    }
    if enabled(conn, "receipts") {
        let receipts = pieces::receipts_by_room(matrix, session, eph_since).await?;
        let shown: serde_json::Map<String, Value> = receipts
            .into_iter()
            .filter(|(room, _)| rooms.contains(room))
            .map(|(room, content)| (room, json!({ "type": "m.receipt", "content": content })))
            .collect();
        quiet &= shown.is_empty();
        body.insert("receipts".to_owned(), json!({ "rooms": shown }));
    }
    if enabled(conn, "typing") {
        let typing_since = since.map_or(0, |found| found.typing);
        let changed = matrix.typing.changed_since(typing_since);
        let shown: serde_json::Map<String, Value> = rooms
            .iter()
            .filter(|room| since.is_none() || changed.contains(room))
            .map(|room| (room.clone(), json!({ "type": "m.typing", "content": { "user_ids": matrix.typing.users(room) } })))
            .collect();
        quiet &= shown.is_empty() || since.is_none();
        body.insert("typing".to_owned(), json!({ "rooms": shown }));
    }
    let _ = current_events;
    Ok(Outcome { body: Value::Object(body), quiet, to_device: to_device_pos })
}
