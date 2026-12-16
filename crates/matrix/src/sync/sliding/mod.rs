mod conn;
mod extensions;
mod rooms;

use std::collections::{BTreeMap, BTreeSet, HashSet};
use std::time::{Duration, Instant};

use acloud_core::chat::RoomListItem;
use axum::Json;
use axum::extract::{Query, State};
use serde::Deserialize;
use serde_json::{Value, json};

use conn::Conn;
pub use conn::Conns;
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

fn matches(item: &RoomListItem, filters: Option<&Value>, direct: &HashSet<String>) -> bool {
    let Some(filters) = filters else {
        return true;
    };
    let flag = |name: &str| filters.get(name).and_then(Value::as_bool);
    let kinds = |name: &str| {
        filters.get(name).and_then(Value::as_array).map(|list| {
            list.iter()
                .filter_map(Value::as_str)
                .map(str::to_owned)
                .collect::<Vec<_>>()
        })
    };
    let space = if item.kind == "space" { "m.space" } else { "" };
    flag("is_dm")
        .is_none_or(|wanted| wanted == (item.kind == "dm" || direct.contains(&item.room_id)))
        && flag("is_invite").is_none_or(|wanted| wanted == (item.membership == "invite"))
        && kinds("room_types").is_none_or(|list| {
            list.iter()
                .any(|kind| kind == space || (kind.is_empty() && space.is_empty()))
        })
        && kinds("not_room_types").is_none_or(|list| !list.iter().any(|kind| kind == space))
}

fn selected(items: &[&RoomListItem], list: &Value) -> Vec<String> {
    let mut chosen = BTreeSet::new();
    let mut ordered = Vec::new();
    for range in list
        .get("ranges")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let start = range.get(0).and_then(Value::as_u64).unwrap_or(0);
        let end = range.get(1).and_then(Value::as_u64).unwrap_or(0);
        let (start, end) = (
            usize::try_from(start).unwrap_or(0),
            usize::try_from(end).unwrap_or(0),
        );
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

async fn direct_rooms(matrix: &Matrix, session: &Session) -> ApiResult<HashSet<String>> {
    let stored = matrix
        .cloud
        .chat
        .account_data(session.user_id, None, "m.direct")
        .await?;
    Ok(stored
        .as_ref()
        .and_then(Value::as_object)
        .into_iter()
        .flat_map(|map| map.values())
        .filter_map(Value::as_array)
        .flatten()
        .filter_map(Value::as_str)
        .map(str::to_owned)
        .collect())
}

type Candidates = BTreeMap<String, Value>;

fn candidates(
    conn: &Conn,
    live: &[&RoomListItem],
    direct: &HashSet<String>,
) -> (Candidates, serde_json::Map<String, Value>) {
    let mut found: Candidates = BTreeMap::new();
    let mut lists = serde_json::Map::new();
    for (name, list) in &conn.lists {
        let filtered: Vec<&RoomListItem> = live
            .iter()
            .copied()
            .filter(|item| matches(item, list.get("filters"), direct))
            .collect();
        lists.insert(name.clone(), json!({ "count": filtered.len() }));
        for room in selected(&filtered, list) {
            found.entry(room).or_insert_with(|| list.clone());
        }
    }
    for (room, subscription) in &conn.subscriptions {
        found.insert(room.clone(), subscription.clone());
    }
    (found, lists)
}

struct Emission {
    rooms: serde_json::Map<String, Value>,
    emitted: Vec<String>,
}

async fn emit(
    ctx: &Context<'_>,
    conn: &Conn,
    live: &[&RoomListItem],
    wanted: &Candidates,
    changed: &BTreeSet<String>,
) -> ApiResult<Emission> {
    let counts: BTreeMap<String, (i64, i64)> = ctx
        .matrix
        .cloud
        .chat
        .unread_counts(ctx.session.user_id)
        .await?
        .into_iter()
        .map(|row| (row.room_id, (row.notification_count, row.highlight_count)))
        .collect();
    let mut found = Emission {
        rooms: serde_json::Map::new(),
        emitted: Vec::new(),
    };
    for (room_id, list) in wanted {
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
            ctx.joined(item, &Config::parse(list), fresh, unread)
                .await?
        };
        found.rooms.insert(room_id.clone(), built);
        found.emitted.push(room_id.clone());
    }
    Ok(found)
}

async fn leavers(
    ctx: &Context<'_>,
    conn: &Conn,
    items: &[RoomListItem],
    rooms: &mut serde_json::Map<String, Value>,
) -> ApiResult<Vec<String>> {
    let mut removed = Vec::new();
    let Some(found) = ctx.since else {
        return Ok(removed);
    };
    for item in items
        .iter()
        .filter(|item| item.membership != "join" && item.membership != "invite")
    {
        if conn.sent.contains(&item.room_id) && item.membership_pos > found.events {
            rooms.insert(item.room_id.clone(), ctx.left(item).await?);
            removed.push(item.room_id.clone());
        }
    }
    Ok(removed)
}

async fn assemble(
    matrix: &Matrix,
    session: &Session,
    conn: &Conn,
    since: Option<Positions>,
    txn: Option<&Value>,
) -> ApiResult<Built> {
    let chat = &matrix.cloud.chat;
    let items = chat.rooms_of_user(session.user_id, None, 1000, 0).await?;
    let live: Vec<&RoomListItem> = items
        .iter()
        .filter(|item| item.membership == "join" || item.membership == "invite")
        .collect();
    let direct = direct_rooms(matrix, session).await?;
    let (wanted, lists) = candidates(conn, &live, &direct);
    let provisional =
        Positions::current(chat, since.map_or(0, |found| found.to_device), now_ms()).await?;
    let ctx = Context {
        matrix,
        session,
        since,
        current: provisional,
        direct: &direct,
    };
    let changed: BTreeSet<String> = match since {
        Some(found) => chat
            .rooms_changed_since(session.user_id, found.events)
            .await?
            .into_iter()
            .map(|item| item.room_id)
            .collect(),
        None => BTreeSet::new(),
    };
    let mut emission = emit(&ctx, conn, &live, &wanted, &changed).await?;
    let removed = leavers(&ctx, conn, &items, &mut emission.rooms).await?;
    let ext = extensions::run(
        matrix,
        session,
        conn,
        since,
        provisional.events,
        &wanted.keys().cloned().collect(),
    )
    .await?;
    let current = Positions {
        to_device: ext.to_device,
        ..provisional
    };
    let quiet = emission.rooms.is_empty() && ext.quiet;
    let mut body = json!({ "lists": lists, "rooms": emission.rooms, "extensions": ext.body });
    if let (Some(txn), Some(object)) = (txn, body.as_object_mut()) {
        object.insert("txn_id".to_owned(), txn.clone());
    }
    Ok(Built {
        body,
        quiet,
        emitted: emission.emitted,
        removed,
        current,
    })
}

pub async fn sync(
    State(matrix): State<Matrix>,
    session: Session,
    Query(params): Query<Params>,
    JsonBody(request): JsonBody<Value>,
) -> ApiResult {
    matrix.start_hub();
    let connection = request
        .get("conn_id")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let key = format!("{}:{}:{connection}", session.user_id, session.device_id);
    let (mut conn, since) = match params.pos.as_deref() {
        None => (matrix.conns.begin(&key), None),
        Some(pos) => {
            let (generation, rest) = pos.split_once('.').unwrap_or((pos, ""));
            let positions = Positions::parse(rest)?;
            (matrix.conns.resume(&key, generation)?, Some(positions))
        }
    };
    if let (Some(pos), Some((answered, body))) = (params.pos.as_deref(), &conn.replay)
        && pos == answered
    {
        return Ok(Json(body.clone()));
    }
    conn.apply(&request);
    let deadline =
        Instant::now() + Duration::from_millis(params.timeout.unwrap_or(0).min(MAX_TIMEOUT_MS));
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
            let mut body = built.body;
            if let Some(object) = body.as_object_mut() {
                object.insert("pos".to_owned(), Value::String(pos));
            }
            if let Some(answered) = params.pos.clone() {
                conn.replay = Some((answered, body.clone()));
            }
            matrix.conns.store(&key, conn);
            return Ok(Json(body));
        }
        waiter.wait(remaining).await;
    }
}
