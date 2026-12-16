use acloud_core::chat::KeySignature;
use axum::Json;
use axum::extract::State;
use serde::Deserialize;
use serde_json::{Map, Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::ids;
use crate::limits::Bucket;
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct Upload {
    master_key: Option<Value>,
    self_signing_key: Option<Value>,
    user_signing_key: Option<Value>,
    auth: Option<Value>,
}

fn checked(
    session: &Session,
    key: Option<Value>,
    usage: &str,
) -> ApiResult<Option<(String, Value)>> {
    let Some(key) = key else {
        return Ok(None);
    };
    let owned = key.get("user_id").and_then(Value::as_str) == Some(session.mxid.as_str());
    let used = key
        .get("usage")
        .and_then(Value::as_array)
        .is_some_and(|list| list.iter().any(|entry| entry == usage));
    if !owned || !used {
        return Err(ApiError::bad_json(
            "Cross-signing keys must name your user and their usage",
        ));
    }
    Ok(Some((usage.to_owned(), key)))
}

pub async fn upload(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<Upload>,
) -> ApiResult {
    matrix
        .limits
        .hit(Bucket::KeyUpload, &session.user_id.to_string())?;
    let chat = &matrix.cloud.chat;
    let keys: Vec<(String, Value)> = [
        checked(&session, body.master_key, "master")?,
        checked(&session, body.self_signing_key, "self_signing")?,
        checked(&session, body.user_signing_key, "user_signing")?,
    ]
    .into_iter()
    .flatten()
    .collect();
    let existing = chat.cross_signing_keys(session.user_id).await?;
    if !existing.is_empty() {
        matrix
            .require_password(&session, body.auth.as_ref())
            .await?;
    }
    chat.upload_cross_signing_keys(session.user_id, &keys)
        .await?;
    matrix
        .audit_session(
            &session,
            "chat.cross_signing.upload",
            "user",
            &session.username,
            &[],
        )
        .await;
    Ok(Json(json!({})))
}

pub async fn signatures(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<Map<String, Value>>,
) -> ApiResult {
    let server = matrix.server_name().await?;
    let chat = &matrix.cloud.chat;
    let mut rows = Vec::new();
    for (mxid, objects) in &body {
        let name = ids::local_username(mxid, &server)
            .ok_or_else(|| ApiError::forbidden("Only local users can be signed"))?;
        let (target, _) = chat
            .user_ids_of(&[name])
            .await?
            .into_iter()
            .next()
            .ok_or_else(|| ApiError::not_found("Unknown user"))?;
        for (key_id, object) in objects.as_object().into_iter().flatten() {
            let signed = object.get("signatures").and_then(Value::as_object);
            for (signer, by_key) in signed.into_iter().flatten() {
                if *signer != session.mxid {
                    return Err(ApiError::forbidden(
                        "You can only upload your own signatures",
                    ));
                }
                for (signer_key, signature) in by_key.as_object().into_iter().flatten() {
                    rows.push(KeySignature {
                        target_user_id: target,
                        target_key_id: key_id.clone(),
                        signer_user_id: session.user_id,
                        signer_key_id: signer_key.clone(),
                        signature: signature.as_str().unwrap_or_default().to_owned(),
                    });
                }
            }
        }
    }
    chat.upload_signatures(session.user_id, &rows).await?;
    Ok(Json(json!({ "failures": {} })))
}
