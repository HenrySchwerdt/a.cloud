use std::collections::BTreeMap;

use acloud_core::chat::ToDeviceDelivery;
use axum::Json;
use axum::extract::{Path, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::ids;
use crate::limits::Bucket;
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct Messages {
    messages: BTreeMap<String, BTreeMap<String, Value>>,
}

pub async fn send(
    State(matrix): State<Matrix>,
    session: Session,
    Path((kind, _txn)): Path<(String, String)>,
    JsonBody(body): JsonBody<Messages>,
) -> ApiResult {
    matrix
        .limits
        .hit(Bucket::ToDevice, &session.user_id.to_string())?;
    let server = matrix.server_name().await?;
    let chat = &matrix.cloud.chat;
    let mut deliveries = Vec::new();
    for (mxid, devices) in &body.messages {
        let Some(name) = ids::local_username(mxid, &server) else {
            continue;
        };
        let Some((user_id, _)) = chat.user_ids_of(&[name]).await?.into_iter().next() else {
            continue;
        };
        if user_id != session.user_id && chat.is_blocked_between(session.user_id, user_id).await? {
            continue;
        }
        for (device, content) in devices {
            deliveries.push(ToDeviceDelivery {
                user_id,
                device_id: (device != "*").then(|| device.clone()),
                content: content.clone(),
            });
        }
    }
    if deliveries.len() > 500 {
        return Err(ApiError::too_large("Too many recipients in one request"));
    }
    chat.send_to_device(&session.mxid, &kind, &deliveries)
        .await?;
    Ok(Json(json!({})))
}
