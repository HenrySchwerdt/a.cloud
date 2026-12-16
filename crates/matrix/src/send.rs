use acloud_core::chat::{Direction, Txn};
use axum::Json;
use axum::extract::{Path, Query, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::engine::Outgoing;
use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::limits::Bucket;
use crate::render;
use crate::signer::Draft;
use crate::state::Matrix;

const STATE_ONLY: [&str; 14] = [
    "m.room.create",
    "m.room.member",
    "m.room.power_levels",
    "m.room.join_rules",
    "m.room.history_visibility",
    "m.room.name",
    "m.room.topic",
    "m.room.avatar",
    "m.room.encryption",
    "m.room.canonical_alias",
    "m.room.tombstone",
    "m.room.guest_access",
    "m.room.server_acl",
    "m.room.redaction",
];

#[derive(Deserialize)]
pub struct Page {
    from: Option<String>,
    to: Option<String>,
    dir: Option<String>,
    limit: Option<i64>,
}

#[derive(Deserialize)]
pub struct Around {
    limit: Option<i64>,
}

#[derive(Deserialize)]
pub struct Redaction {
    reason: Option<String>,
}

pub fn token(position: i64) -> String {
    format!("s{position}")
}

pub fn position(token: &str) -> ApiResult<i64> {
    token
        .strip_prefix('s')
        .and_then(|rest| rest.split('_').next())
        .and_then(|digits| digits.parse().ok())
        .ok_or_else(|| ApiError::invalid_param("Invalid pagination token"))
}

fn txn_of(session: &Session, txn_id: &str) -> Txn {
    Txn {
        user_id: session.user_id,
        device_id: session.device_id.clone(),
        txn_id: txn_id.to_owned(),
    }
}

pub async fn send(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, kind, txn_id)): Path<(String, String, String)>,
    JsonBody(content): JsonBody<Value>,
) -> ApiResult {
    if STATE_ONLY.contains(&kind.as_str()) || kind.len() > 255 {
        return Err(ApiError::forbidden(
            "This event type cannot be sent as a message",
        ));
    }
    matrix
        .limits
        .hit(Bucket::Send, &session.user_id.to_string())?;
    let mut out = Outgoing::new(Draft {
        event_type: kind,
        state_key: None,
        sender: session.mxid.clone(),
        content,
    });
    out.txn = Some(txn_of(&session, &txn_id));
    let appended = matrix.send_one(&room_id, out).await?;
    Ok(Json(json!({ "event_id": appended.event_id })))
}

pub async fn redact(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, event_id, txn_id)): Path<(String, String, String)>,
    JsonBody(body): JsonBody<Redaction>,
) -> ApiResult {
    matrix
        .limits
        .hit(Bucket::Send, &session.user_id.to_string())?;
    let target = matrix
        .cloud
        .chat
        .event(&room_id, session.user_id, &event_id)
        .await?;
    let mut content = json!({ "redacts": event_id });
    if let (Some(reason), Some(object)) = (body.reason, content.as_object_mut()) {
        object.insert("reason".to_owned(), Value::String(reason));
    }
    let mut out = Outgoing::new(Draft {
        event_type: "m.room.redaction".to_owned(),
        state_key: None,
        sender: session.mxid.clone(),
        content,
    });
    out.txn = Some(txn_of(&session, &txn_id));
    out.redacts = Some(target);
    let appended = matrix.send_one(&room_id, out).await?;
    Ok(Json(json!({ "event_id": appended.event_id })))
}

pub(crate) async fn require_seen(
    matrix: &Matrix,
    session: &Session,
    room_id: &str,
) -> ApiResult<()> {
    match matrix.cloud.chat.view(room_id, session.user_id).await? {
        acloud_core::chat::View::Joined | acloud_core::chat::View::Left { .. } => Ok(()),
        _ => Err(ApiError::forbidden("You are not in this room")),
    }
}

pub async fn messages(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    Query(page): Query<Page>,
) -> ApiResult {
    require_seen(&matrix, &session, &room_id).await?;
    let backward = page.dir.as_deref() != Some("f");
    let from = page.from.as_deref().map(position).transpose()?;
    let to = page.to.as_deref().map(position).transpose()?;
    let direction = if backward {
        Direction::Backward
    } else {
        Direction::Forward
    };
    let timeline = matrix
        .cloud
        .chat
        .timeline(
            &room_id,
            session.user_id,
            direction,
            from,
            to,
            page.limit.unwrap_or(10),
        )
        .await?;
    let mut body = json!({
        "chunk": render::events(&timeline.events),
        "start": token(from.unwrap_or(if backward { matrix.cloud.chat.max_stream_pos().await? + 1 } else { 0 })),
    });
    if let (Some(last), Some(object)) = (timeline.events.last(), body.as_object_mut())
        && timeline.has_more
    {
        object.insert("end".to_owned(), json!(token(last.stream_pos)));
    }
    Ok(Json(body))
}

pub async fn event(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, event_id)): Path<(String, String)>,
) -> ApiResult {
    require_seen(&matrix, &session, &room_id).await?;
    let found = matrix
        .cloud
        .chat
        .event(&room_id, session.user_id, &event_id)
        .await?;
    Ok(Json(render::client_event(&found)))
}

pub async fn context(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, event_id)): Path<(String, String)>,
    Query(around): Query<Around>,
) -> ApiResult {
    require_seen(&matrix, &session, &room_id).await?;
    let chat = &matrix.cloud.chat;
    let found = chat.event(&room_id, session.user_id, &event_id).await?;
    let half = (around.limit.unwrap_or(10) / 2).max(1);
    let before = chat
        .timeline(
            &room_id,
            session.user_id,
            Direction::Backward,
            Some(found.stream_pos),
            None,
            half,
        )
        .await?;
    let after = chat
        .timeline(
            &room_id,
            session.user_id,
            Direction::Forward,
            Some(found.stream_pos),
            None,
            half,
        )
        .await?;
    let state = chat.state_at(&room_id, found.stream_pos).await?;
    Ok(Json(json!({
        "event": render::client_event(&found),
        "events_before": render::events(&before.events),
        "events_after": render::events(&after.events),
        "state": render::events(&state),
        "start": token(before.events.last().map_or(found.stream_pos, |event| event.stream_pos)),
        "end": token(after.events.last().map_or(found.stream_pos, |event| event.stream_pos)),
    })))
}
