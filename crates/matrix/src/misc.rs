use axum::Json;
use axum::extract::{Path, State};
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::state::Matrix;

pub async fn push_rules(_session: Session) -> Json<Value> {
    Json(json!({
        "global": { "override": [], "content": [], "room": [], "sender": [], "underride": [] },
    }))
}

pub async fn pushers(_session: Session) -> Json<Value> {
    Json(json!({ "pushers": [] }))
}

pub async fn third_party_protocols() -> Json<Value> {
    Json(json!({}))
}

pub async fn threepids(_session: Session) -> Json<Value> {
    Json(json!({ "threepids": [] }))
}

pub async fn public_rooms() -> Json<Value> {
    Json(json!({ "chunk": [], "total_room_count_estimate": 0 }))
}

pub async fn unrecognized() -> ApiError {
    ApiError::unrecognized()
}

pub async fn turn_server(_session: Session) -> ApiError {
    ApiError::not_found("No TURN server is configured")
}

fn own(session: &Session, user: &str) -> ApiResult<()> {
    if user == session.mxid {
        Ok(())
    } else {
        Err(ApiError::forbidden("You can only change your own tags"))
    }
}

pub async fn tags(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user, room)): Path<(String, String)>,
) -> ApiResult {
    own(&session, &user)?;
    let stored = matrix
        .cloud
        .chat
        .account_data(session.user_id, Some(&room), "m.tag")
        .await?;
    Ok(Json(
        json!({ "tags": stored.and_then(|found| found.get("tags").cloned()).unwrap_or_else(|| json!({})) }),
    ))
}

pub async fn set_tag(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user, room, tag)): Path<(String, String, String)>,
    JsonBody(body): JsonBody<Value>,
) -> ApiResult {
    own(&session, &user)?;
    let chat = &matrix.cloud.chat;
    let mut tags = chat
        .account_data(session.user_id, Some(&room), "m.tag")
        .await?
        .and_then(|found| found.get("tags").cloned())
        .unwrap_or_else(|| json!({}));
    if let Some(map) = tags.as_object_mut() {
        map.insert(tag, body);
    }
    chat.set_account_data(
        session.user_id,
        Some(&room),
        "m.tag",
        &json!({ "tags": tags }),
    )
    .await?;
    Ok(Json(json!({})))
}

pub async fn remove_tag(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user, room, tag)): Path<(String, String, String)>,
) -> ApiResult {
    own(&session, &user)?;
    let chat = &matrix.cloud.chat;
    let mut tags = chat
        .account_data(session.user_id, Some(&room), "m.tag")
        .await?
        .and_then(|found| found.get("tags").cloned())
        .unwrap_or_else(|| json!({}));
    if let Some(map) = tags.as_object_mut() {
        map.remove(&tag);
    }
    chat.set_account_data(
        session.user_id,
        Some(&room),
        "m.tag",
        &json!({ "tags": tags }),
    )
    .await?;
    Ok(Json(json!({})))
}
