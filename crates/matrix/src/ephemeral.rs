use acloud_core::chat::Membership;
use axum::Json;
use axum::extract::{Path, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::engine::now_ms;
use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::limits::Bucket;
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct Typing {
    typing: bool,
    timeout: Option<i64>,
}

#[derive(Deserialize)]
pub struct ReceiptBody {
    thread_id: Option<String>,
}

#[derive(Deserialize)]
pub struct Markers {
    #[serde(rename = "m.fully_read")]
    fully_read: Option<String>,
    #[serde(rename = "m.read")]
    read: Option<String>,
    #[serde(rename = "m.read.private")]
    read_private: Option<String>,
}

fn own(session: &Session, user_id: &str) -> ApiResult<()> {
    if user_id == session.mxid {
        Ok(())
    } else {
        Err(ApiError::forbidden("You can only act for yourself"))
    }
}

pub async fn typing(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, user_id)): Path<(String, String)>,
    JsonBody(body): JsonBody<Typing>,
) -> ApiResult {
    own(&session, &user_id)?;
    matrix
        .limits
        .hit(Bucket::Typing, &session.user_id.to_string())?;
    if matrix.cloud.chat.view(&room_id, session.user_id).await? != acloud_core::chat::View::Joined {
        return Err(ApiError::forbidden("You are not in this room"));
    }
    matrix.typing.set(
        &room_id,
        &session.mxid,
        body.typing,
        body.timeout.unwrap_or(30_000),
    );
    let members = matrix
        .cloud
        .chat
        .member_user_ids(&room_id, Membership::Join)
        .await?;
    matrix.hub.wake(&members);
    Ok(Json(json!({})))
}

pub async fn receipt(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room_id, kind, event_id)): Path<(String, String, String)>,
    JsonBody(body): JsonBody<ReceiptBody>,
) -> ApiResult {
    matrix
        .limits
        .hit(Bucket::Receipt, &session.user_id.to_string())?;
    let chat = &matrix.cloud.chat;
    match kind.as_str() {
        "m.read" | "m.read.private" => {
            chat.set_receipt(
                &room_id,
                session.user_id,
                &kind,
                body.thread_id.as_deref().filter(|id| *id != "main"),
                &event_id,
                now_ms(),
            )
            .await?;
        }
        "m.fully_read" => {
            chat.set_read_markers(
                &room_id,
                session.user_id,
                Some(&event_id),
                None,
                None,
                now_ms(),
            )
            .await?;
        }
        _ => return Err(ApiError::invalid_param("Unknown receipt type")),
    }
    Ok(Json(json!({})))
}

pub async fn read_markers(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    JsonBody(body): JsonBody<Markers>,
) -> ApiResult {
    matrix
        .limits
        .hit(Bucket::Receipt, &session.user_id.to_string())?;
    matrix
        .cloud
        .chat
        .set_read_markers(
            &room_id,
            session.user_id,
            body.fully_read.as_deref(),
            body.read.as_deref(),
            body.read_private.as_deref(),
            now_ms(),
        )
        .await?;
    Ok(Json(json!({})))
}

pub async fn set_account_data(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user_id, kind)): Path<(String, String)>,
    JsonBody(content): JsonBody<Value>,
) -> ApiResult {
    own(&session, &user_id)?;
    matrix
        .cloud
        .chat
        .set_account_data(session.user_id, None, &kind, &content)
        .await?;
    Ok(Json(json!({})))
}

pub async fn get_account_data(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user_id, kind)): Path<(String, String)>,
) -> ApiResult {
    own(&session, &user_id)?;
    let found = matrix
        .cloud
        .chat
        .account_data(session.user_id, None, &kind)
        .await?;
    found
        .map(Json)
        .ok_or_else(|| ApiError::not_found("Account data not found"))
}

pub async fn set_room_account_data(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user_id, room_id, kind)): Path<(String, String, String)>,
    JsonBody(content): JsonBody<Value>,
) -> ApiResult {
    own(&session, &user_id)?;
    matrix
        .cloud
        .chat
        .set_account_data(session.user_id, Some(&room_id), &kind, &content)
        .await?;
    Ok(Json(json!({})))
}

pub async fn get_room_account_data(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user_id, room_id, kind)): Path<(String, String, String)>,
) -> ApiResult {
    own(&session, &user_id)?;
    let found = matrix
        .cloud
        .chat
        .account_data(session.user_id, Some(&room_id), &kind)
        .await?;
    found
        .map(Json)
        .ok_or_else(|| ApiError::not_found("Account data not found"))
}

pub async fn create_filter(
    State(matrix): State<Matrix>,
    session: Session,
    Path(user_id): Path<String>,
    JsonBody(filter): JsonBody<Value>,
) -> ApiResult {
    own(&session, &user_id)?;
    let id = acloud_core::secret::random_token(10);
    matrix
        .cloud
        .chat
        .set_account_data(
            session.user_id,
            None,
            &format!("org.acloud.filter.{id}"),
            &filter,
        )
        .await?;
    Ok(Json(json!({ "filter_id": id })))
}

pub async fn get_filter(
    State(matrix): State<Matrix>,
    session: Session,
    Path((user_id, id)): Path<(String, String)>,
) -> ApiResult {
    own(&session, &user_id)?;
    let found = matrix
        .cloud
        .chat
        .account_data(session.user_id, None, &format!("org.acloud.filter.{id}"))
        .await?;
    found
        .map(Json)
        .ok_or_else(|| ApiError::not_found("Filter not found"))
}
