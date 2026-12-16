use std::collections::{BTreeMap, HashMap};

use acloud_core::chat::{AccountData, Chat, Direction, Receipt, StoredEvent};
use serde_json::{Map, Value, json};

use crate::error::ApiResult;
use crate::extract::Session;
use crate::state::Matrix;

pub struct Slice {
    pub events: Vec<StoredEvent>,
    pub limited: bool,
}

pub async fn slice(
    chat: &Chat,
    room_id: &str,
    user_id: i64,
    since: Option<i64>,
    upto: i64,
    limit: i64,
) -> ApiResult<Slice> {
    if let Some(since) = since {
        let forward = chat
            .timeline(
                room_id,
                user_id,
                Direction::Forward,
                Some(since),
                Some(upto),
                limit,
            )
            .await?;
        if !forward.has_more {
            return Ok(Slice {
                events: forward.events,
                limited: false,
            });
        }
    }
    let mut latest = chat
        .timeline(
            room_id,
            user_id,
            Direction::Backward,
            Some(upto + 1),
            None,
            limit,
        )
        .await?;
    latest.events.reverse();
    Ok(Slice {
        limited: latest.has_more || since.is_some(),
        events: latest.events,
    })
}

pub async fn state_gap(
    chat: &Chat,
    room_id: &str,
    user_id: i64,
    since: i64,
    before: i64,
) -> ApiResult<Vec<StoredEvent>> {
    let gap = chat
        .timeline(
            room_id,
            user_id,
            Direction::Forward,
            Some(since),
            Some(before - 1),
            1000,
        )
        .await?;
    Ok(gap
        .events
        .into_iter()
        .filter(|event| event.state_key.is_some())
        .collect())
}

pub fn receipts_content(rows: &[&Receipt], names: &HashMap<i64, String>) -> Value {
    let mut content: BTreeMap<String, BTreeMap<String, Map<String, Value>>> = BTreeMap::new();
    for row in rows {
        let Some(user) = names.get(&row.user_id) else {
            continue;
        };
        let mut entry = Map::new();
        entry.insert("ts".to_owned(), json!(row.ts));
        if !row.thread_id.is_empty() {
            entry.insert("thread_id".to_owned(), json!(row.thread_id));
        }
        content
            .entry(row.event_id.clone())
            .or_default()
            .entry(row.receipt_type.clone())
            .or_default()
            .insert(user.clone(), Value::Object(entry));
    }
    json!(content)
}

pub async fn receipts_by_room(
    matrix: &Matrix,
    session: &Session,
    since: i64,
) -> ApiResult<BTreeMap<String, Value>> {
    let rows = matrix
        .cloud
        .chat
        .receipts_since(session.user_id, since)
        .await?;
    let ids: Vec<i64> = rows.iter().map(|row| row.user_id).collect();
    let names = matrix.mxids(&ids).await?;
    let mut rooms: BTreeMap<String, Vec<&Receipt>> = BTreeMap::new();
    for row in &rows {
        rooms.entry(row.room_id.clone()).or_default().push(row);
    }
    Ok(rooms
        .into_iter()
        .map(|(room, found)| (room, receipts_content(&found, &names)))
        .collect())
}

pub struct AccountEvents {
    pub global: Vec<Value>,
    pub rooms: BTreeMap<String, Vec<Value>>,
}

pub async fn account_events(
    matrix: &Matrix,
    session: &Session,
    since: i64,
) -> ApiResult<AccountEvents> {
    let rows: Vec<AccountData> = matrix
        .cloud
        .chat
        .account_data_since(session.user_id, since)
        .await?;
    let mut found = AccountEvents {
        global: Vec::new(),
        rooms: BTreeMap::new(),
    };
    for row in rows {
        let event = json!({ "type": row.data_type, "content": row.content });
        match row.room_id {
            Some(room) => found.rooms.entry(room).or_default().push(event),
            None => found.global.push(event),
        }
    }
    Ok(found)
}

pub async fn to_device(
    matrix: &Matrix,
    session: &Session,
    since: i64,
) -> ApiResult<(Vec<Value>, i64)> {
    let chat = &matrix.cloud.chat;
    if since > 0 {
        chat.ack_to_device(session.user_id, &session.device_id, since)
            .await?;
    }
    let messages = chat
        .to_device_since(session.user_id, &session.device_id, since, 100)
        .await?;
    let last = messages.last().map_or(since, |message| message.stream_id);
    let events = messages
        .into_iter()
        .map(|message| json!({ "type": message.event_type, "sender": message.sender, "content": message.content }))
        .collect();
    Ok((events, last))
}

pub async fn device_lists(
    matrix: &Matrix,
    session: &Session,
    since: i64,
    current: i64,
) -> ApiResult<Vec<String>> {
    let changed = matrix
        .cloud
        .chat
        .device_list_changes_for(session.user_id, since, Some(current))
        .await?;
    let names = matrix.mxids(&changed).await?;
    let mut list: Vec<String> = names.into_values().collect();
    list.sort();
    Ok(list)
}

pub async fn key_counts(
    matrix: &Matrix,
    session: &Session,
) -> ApiResult<(BTreeMap<String, i64>, Vec<String>)> {
    let chat = &matrix.cloud.chat;
    let counts = chat
        .one_time_key_counts(session.user_id, &session.device_id)
        .await?;
    let fallback = chat
        .unused_fallback_algorithms(session.user_id, &session.device_id)
        .await?;
    Ok((counts, fallback))
}
