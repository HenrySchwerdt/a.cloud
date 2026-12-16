use acloud_core::chat::{MemberChange, Membership};
use axum::Json;
use axum::extract::{Path, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::engine::Outgoing;
use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::limits::Bucket;
use crate::signer::Draft;
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct Target {
    user_id: String,
    reason: Option<String>,
}

#[derive(Deserialize)]
pub struct Reason {
    reason: Option<String>,
}

async fn change(
    matrix: &Matrix,
    session: &Session,
    room_id: &str,
    target: (i64, &str),
    membership: Membership,
    extra: Value,
) -> ApiResult {
    let mut content = json!({ "membership": membership.as_str() });
    if let (Some(object), Some(more)) = (content.as_object_mut(), extra.as_object()) {
        object.extend(more.clone());
    }
    let mut out = Outgoing::new(Draft {
        event_type: "m.room.member".to_owned(),
        state_key: Some(target.1.to_owned()),
        sender: session.mxid.clone(),
        content,
    });
    out.member = Some(MemberChange {
        user_id: target.0,
        membership,
    });
    let appended = matrix.send_one(room_id, out).await?;
    matrix
        .audit_session(
            session,
            "chat.membership",
            "chat_room",
            room_id,
            &[("membership", membership.as_str()), ("target", target.1)],
        )
        .await;
    Ok(Json(json!({ "event_id": appended.event_id })))
}

fn reason(reason: Option<String>) -> Value {
    reason.map_or_else(|| json!({}), |text| json!({ "reason": text }))
}

async fn own_join(matrix: &Matrix, session: &Session, room_id: &str) -> ApiResult {
    if !room_id.starts_with('!') {
        return Err(ApiError::not_found("Room aliases are not supported"));
    }
    let user = matrix.cloud.users.find(session.user_id).await?;
    change(
        matrix,
        session,
        room_id,
        (session.user_id, &session.mxid),
        Membership::Join,
        json!({ "displayname": user.display_name }),
    )
    .await
    .map(|Json(body)| Json(json!({ "room_id": room_id, "event_id": body["event_id"] })))
}

pub async fn join(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
) -> ApiResult {
    own_join(&matrix, &session, &room_id).await
}

pub async fn join_room(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    JsonBody(_body): JsonBody<Value>,
) -> ApiResult {
    own_join(&matrix, &session, &room_id).await
}

pub async fn leave(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    JsonBody(body): JsonBody<Reason>,
) -> ApiResult {
    change(
        &matrix,
        &session,
        &room_id,
        (session.user_id, &session.mxid),
        Membership::Leave,
        reason(body.reason),
    )
    .await
}

pub async fn forget(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
) -> ApiResult {
    match matrix.cloud.chat.view(&room_id, session.user_id).await? {
        acloud_core::chat::View::Joined | acloud_core::chat::View::Invited => Err(ApiError::new(
            axum::http::StatusCode::BAD_REQUEST,
            "M_UNKNOWN",
            "You must leave the room before forgetting it",
        )),
        _ => Ok(Json(json!({}))),
    }
}

pub async fn invite(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    JsonBody(body): JsonBody<Target>,
) -> ApiResult {
    matrix
        .limits
        .hit(Bucket::Invite, &session.user_id.to_string())?;
    let (user_id, mxid) = matrix.resolve(&body.user_id).await?;
    if user_id == session.user_id
        || matrix
            .cloud
            .chat
            .is_blocked_between(session.user_id, user_id)
            .await?
    {
        return Err(ApiError::forbidden("You cannot invite this user"));
    }
    change(
        &matrix,
        &session,
        &room_id,
        (user_id, &mxid),
        Membership::Invite,
        reason(body.reason),
    )
    .await
    .map(|_| Json(json!({})))
}

async fn moderate(
    matrix: Matrix,
    session: Session,
    room_id: String,
    body: Target,
    membership: Membership,
) -> ApiResult {
    let (user_id, mxid) = matrix.resolve(&body.user_id).await?;
    change(
        &matrix,
        &session,
        &room_id,
        (user_id, &mxid),
        membership,
        reason(body.reason),
    )
    .await
    .map(|_| Json(json!({})))
}

pub async fn kick(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    JsonBody(body): JsonBody<Target>,
) -> ApiResult {
    moderate(matrix, session, room_id, body, Membership::Leave).await
}

pub async fn unban(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    JsonBody(body): JsonBody<Target>,
) -> ApiResult {
    moderate(matrix, session, room_id, body, Membership::Leave).await
}

pub async fn ban(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    JsonBody(body): JsonBody<Target>,
) -> ApiResult {
    moderate(matrix, session, room_id, body, Membership::Ban).await
}
