use acloud_core::chat::Membership;
use axum::Json;
use axum::extract::{Path, Query, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::engine::Outgoing;
use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::render;
use crate::signer::Draft;
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct MemberFilter {
    membership: Option<String>,
    not_membership: Option<String>,
}

pub async fn joined_rooms(State(matrix): State<Matrix>, session: Session) -> ApiResult {
    let rooms = matrix
        .cloud
        .chat
        .rooms_of_user(session.user_id, Some(Membership::Join), 1000, 0)
        .await?;
    let ids: Vec<String> = rooms.into_iter().map(|room| room.room_id).collect();
    Ok(Json(json!({ "joined_rooms": ids })))
}

pub async fn state(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
) -> ApiResult {
    let events = matrix.cloud.chat.state(&room_id, session.user_id).await?;
    Ok(Json(Value::Array(render::events(&events))))
}

async fn state_content(
    matrix: &Matrix,
    session: &Session,
    room_id: &str,
    kind: &str,
    key: &str,
) -> ApiResult {
    let event = matrix
        .cloud
        .chat
        .state_event_for(room_id, session.user_id, kind, key)
        .await?
        .ok_or_else(|| ApiError::not_found("State event not found"))?;
    Ok(Json(event.content))
}

pub async fn state_event(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, kind, key)): Path<(String, String, String)>,
) -> ApiResult {
    state_content(&matrix, &session, &room_id, &kind, &key).await
}

pub async fn state_event_keyless(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, kind)): Path<(String, String)>,
) -> ApiResult {
    state_content(&matrix, &session, &room_id, &kind, "").await
}

async fn put_state(
    matrix: &Matrix,
    session: &Session,
    room_id: &str,
    kind: &str,
    key: &str,
    content: Value,
) -> ApiResult {
    if kind == "m.room.member" || kind == "m.room.create" {
        return Err(ApiError::forbidden(
            "Use the membership endpoints for this event",
        ));
    }
    let out = Outgoing::new(Draft {
        event_type: kind.to_owned(),
        state_key: Some(key.to_owned()),
        sender: session.mxid.clone(),
        content,
    });
    let appended = matrix.send_one(room_id, out).await?;
    Ok(Json(json!({ "event_id": appended.event_id })))
}

pub async fn set_state(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, kind, key)): Path<(String, String, String)>,
    JsonBody(content): JsonBody<Value>,
) -> ApiResult {
    put_state(&matrix, &session, &room_id, &kind, &key, content).await
}

pub async fn set_state_keyless(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, kind)): Path<(String, String)>,
    JsonBody(content): JsonBody<Value>,
) -> ApiResult {
    put_state(&matrix, &session, &room_id, &kind, "", content).await
}

pub async fn members(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    Query(filter): Query<MemberFilter>,
) -> ApiResult {
    let all = matrix
        .cloud
        .chat
        .members(&room_id, session.user_id, None)
        .await?;
    let chunk: Vec<Value> = all
        .iter()
        .filter(|event| {
            let found = event.content.get("membership").and_then(Value::as_str);
            filter
                .membership
                .as_deref()
                .is_none_or(|wanted| found == Some(wanted))
                && filter
                    .not_membership
                    .as_deref()
                    .is_none_or(|unwanted| found != Some(unwanted))
        })
        .map(render::client_event)
        .collect();
    Ok(Json(json!({ "chunk": chunk })))
}

pub async fn joined_members(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
) -> ApiResult {
    let joined = matrix
        .cloud
        .chat
        .members(&room_id, session.user_id, Some(Membership::Join))
        .await?;
    let map: serde_json::Map<String, Value> = joined
        .iter()
        .filter_map(|event| {
            let user = event.state_key.clone()?;
            let name = event
                .content
                .get("displayname")
                .cloned()
                .unwrap_or(Value::Null);
            Some((user, json!({ "display_name": name, "avatar_url": null })))
        })
        .collect();
    Ok(Json(json!({ "joined": map })))
}
