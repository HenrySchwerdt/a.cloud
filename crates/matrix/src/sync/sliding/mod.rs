mod conn;
mod extensions;
mod rooms;

use std::collections::{BTreeMap, BTreeSet};
use std::time::{Duration, Instant};

use acloud_core::chat::RoomListItem;
use axum::Json;
use axum::extract::{Query, State};
use serde::Deserialize;
use serde_json::{Value, json};

pub use conn::Conns;
use conn::Conn;
use rooms::{Config, Context};

use super::positions::Positions;
use crate::engine::now_ms;
use crate::error::ApiResult;
use crate::extract::{JsonBody, Session};
use crate::state::Matrix;

const MAX_TIMEOUT_MS: u64 = 30_000;

#[derive(Deserialize)]
pub struct Params {
    pos: Option<String>,
    timeout: Option<u64>,
}

fn matches(item: &RoomListItem, filters: Option<&Value>) -> bool {
    let Some(filters) = filters else {
        return true;
    };
    let flag = |name: &str| filters.get(name).and_then(Value::as_bool);
    let kinds = |name: &str| {
        filters
            .get(name)
            .and_then(Value::as_array)
            .map(|list| list.iter().filter_map(Value::as_str).map(str::to_owned).collect::<Vec<_>>())
    };
    let space = if item.kind == "space" { "m.space" } else { "" };
    flag("is_dm").is_none_or(|wanted| wanted == (item.kind == "dm"))
        && flag("is_invite").is_none_or(|wanted| wanted == (item.membership == "invite"))
        && kinds("room_types").is_none_or(|list| list.iter().any(|kind| kind == space || (kind.is_empty() && space.is_empty())))
        && kinds("not_room_types").is_none_or(|list| !list.iter().any(|kind| kind == space))
}

fn selected(items: &[&RoomListItem], list: &Value) -> Vec<String> {
    let mut chosen = BTreeSet::new();
    let mut ordered = Vec::new();
    for range in list.get("ranges").and_then(Value::as_array).into_iter().flatten() {
        let start = range.get(0).and_then(Value::as_u64).unwrap_or(0);
        let end = range.get(1).and_then(Value::as_u64).unwrap_or(0);
        let (start, end) = (usize::try_from(start).unwrap_or(0), usize::try_from(end).unwrap_or(0));
        for item in items.iter().skip(start).take(end.saturating_sub(start) + 1) {
            if chosen.insert(item.room_id.clone()) {
                ordered.push(item.room_id.clone());
            }
        }
    }
    ordered
}

struct Built {
    body: Value,
    quiet: bool,
    emitted: Vec<String>,
    removed: Vec<String>,
    current: Positions,
}

async fn assemble(matrix: &Matrix, session: &Session, conn: &Conn, since: Option<Positions>, txn: Option<&Value>) -> ApiResult<Built> {
    let chat = &matrix.cloud.chat;
    let user = session.user_id;
    let items = chat.rooms_of_user(user, None, 1000, 0).await?;
    let live: Vec<&RoomListItem> = items.iter().filter(|item| item.membership == "join" || item.membership == "invite").collect();
    let mut candidates: BTreeMap<String, Value> = BTreeMap::new();
    let mut lists = serde_json::Map::new();
    for (name, list) in &conn.lists {
        let filtered: Vec<&RoomListItem> = live.iter().copied().filter(|item| matches(item, list.get("filters"))).collect();
        lists.insert(name.clone(), json!({ "count": filtered.len() }));
        for room in selected(&filtered, list) {
            candidates.entry(room).or_insert_with(|| list.clone());
        }
    }
    for (room, subscription) in &conn.subscriptions {
        candidates.insert(room.clone(), subscription.clone());
    }
    let (to_device_hint, current_typing) = (since.map_or(0, |found| found.to_device), now_ms());
    let provisional = Positions::current(chat, to_device_hint, current_typing).await?;
    let ctx = Context { matrix, session, since, current: provisional };
    let changed: BTreeSet<String> = match since {
        Some(found) => chat.rooms_changed_since(user, found.events).await?.into_iter().map(|item| item.room_id).collect(),
        None => BTreeSet::new(),
    };
    let counts: BTreeMap<String, (i64, i64)> = chat
        .unread_counts(user)
        .await?
        .into_iter()
        .map(|row| (row.room_id, (row.notification_count, row.highlight_count)))
        .collect();
    let mut rooms = serde_json::Map::new();
    let mut emitted = Vec::new();
    for (room_id, list) in &candidates {
        let Some(item) = live.iter().find(|item| &item.room_id == room_id) else {
            continue;
        };
        let fresh = !conn.sent.contains(room_id);
        if !fresh && !changed.contains(room_id) {
            continue;
        }
        let built = if item.membership == "invite" {
            ctx.invite(item).await?
        } else {
            let unread = counts.get(room_id).copied().unwrap_or((0, 0));
            ctx.joined(item, &Config::parse(list), fresh, unread).await?
        };
        rooms.insert(room_id.clone(), built);
        emitted.push(room_id.clone());
    }
    let mut removed = Vec::new();
    if let Some(found) = since {
        for item in items.iter().filter(|item| item.membership != "join" && item.membership != "invite") {
            if conn.sent.contains(&item.room_id) && item.membership_pos > found.events {
                rooms.insert(item.room_id.clone(), ctx.left(item).await?);
                removed.push(item.room_id.clone());
            }
        }
    }
    let ext = extensions::run(matrix, session, conn, since, provisional.events, &candidates.keys().cloned().collect()).await?;
    let current = Positions { to_device: ext.to_device, ..provisional };
    let mut body = json!({ "lists": lists, "rooms": rooms, "extensions": ext.body });
    if let (Some(txn), Some(object)) = (txn, body.as_object_mut()) {
        object.insert("txn_id".to_owned(), txn.clone());
    }
    Ok(Built { body, quiet: rooms.is_empty() && ext.quiet, emitted, removed, current })
}

pub async fn sync(
    State(matrix): State<Matrix>,
    session: Session,
    Query(params): Query<Params>,
    JsonBody(request): JsonBody<Value>,
) -> ApiResult {
    matrix.start_hub();
    let connection = request.get("conn_id").and_then(Value::as_str).unwrap_or_default();
    let key = format!("{}:{}:{connection}", session.user_id, session.device_id);
    let (mut conn, since) = match params.pos.as_deref() {
        None => (matrix.conns.begin(&key), None),
        Some(pos) => {
            let (generation, rest) = pos.split_once('.').unwrap_or((pos, ""));
            let positions = Positions::parse(rest)?;
            (matrix.conns.resume(&key, generation)?, Some(positions))
        }
    };
    conn.apply(&request);
    let deadline = Instant::now() + Duration::from_millis(params.timeout.unwrap_or(0).min(MAX_TIMEOUT_MS));
    let waiter = matrix.hub.register(session.user_id);
    loop {
        let built = assemble(&matrix, &session, &conn, since, request.get("txn_id")).await?;
        let remaining = deadline.saturating_duration_since(Instant::now());
        if since.is_none() || !built.quiet || remaining.is_zero() {
            conn.sent.extend(built.emitted);
            for room in &built.removed {
                conn.sent.remove(room);
            }
            conn.positions = built.current;
            let pos = format!("{}.{}", conn.generation, built.current.encode());
            matrix.conns.store(&key, conn);
            let mut body = built.body;
            if let Some(object) = body.as_object_mut() {
                object.insert("pos".to_owned(), Value::String(pos));
            }
            return Ok(Json(body));
        }
        waiter.wait(remaining).await;
    }
}
