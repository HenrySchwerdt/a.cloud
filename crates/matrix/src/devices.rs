use acloud_core::chat::Device;
use axum::Json;
use axum::extract::{Path, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct Rename {
    display_name: Option<String>,
}

#[derive(Deserialize)]
pub struct Removal {
    auth: Option<Value>,
}

#[derive(Deserialize)]
pub struct BulkRemoval {
    devices: Vec<String>,
    auth: Option<Value>,
}

fn render(device: &Device) -> Value {
    json!({
        "device_id": device.device_id,
        "display_name": device.display_name,
        "last_seen_ip": device.last_seen_ip,
        "last_seen_ts": device.last_seen_at * 1000,
    })
}

pub async fn list(State(matrix): State<Matrix>, session: Session) -> ApiResult {
    let devices = matrix.cloud.chat.devices(session.user_id).await?;
    Ok(Json(
        json!({ "devices": devices.iter().map(render).collect::<Vec<_>>() }),
    ))
}

pub async fn show(
    State(matrix): State<Matrix>,
    session: Session,
    Path(device_id): Path<String>,
) -> ApiResult {
    let device = matrix
        .cloud
        .chat
        .device(session.user_id, &device_id)
        .await?;
    Ok(Json(render(&device)))
}

pub async fn rename(
    State(matrix): State<Matrix>,
    session: Session,
    Path(device_id): Path<String>,
    JsonBody(body): JsonBody<Rename>,
) -> ApiResult {
    let name = body
        .display_name
        .ok_or_else(|| ApiError::missing_param("Missing display_name"))?;
    matrix
        .cloud
        .chat
        .rename_device(session.user_id, &device_id, &name)
        .await?;
    matrix
        .audit_session(
            &session,
            "chat.device.rename",
            "chat_device",
            &device_id,
            &[],
        )
        .await;
    Ok(Json(json!({})))
}

pub async fn remove(
    State(matrix): State<Matrix>,
    session: Session,
    Path(device_id): Path<String>,
    JsonBody(body): JsonBody<Removal>,
) -> ApiResult {
    matrix
        .require_password(&session, body.auth.as_ref())
        .await?;
    matrix
        .cloud
        .chat
        .delete_device(session.user_id, &device_id)
        .await?;
    matrix
        .audit_session(
            &session,
            "chat.device.delete",
            "chat_device",
            &device_id,
            &[],
        )
        .await;
    Ok(Json(json!({})))
}

pub async fn remove_many(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<BulkRemoval>,
) -> ApiResult {
    matrix
        .require_password(&session, body.auth.as_ref())
        .await?;
    for device_id in &body.devices {
        match matrix
            .cloud
            .chat
            .delete_device(session.user_id, device_id)
            .await
        {
            Ok(()) | Err(acloud_core::Error::NotFound) => {}
            Err(error) => return Err(error.into()),
        }
        matrix
            .audit_session(
                &session,
                "chat.device.delete",
                "chat_device",
                device_id,
                &[],
            )
            .await;
    }
    Ok(Json(json!({})))
}
