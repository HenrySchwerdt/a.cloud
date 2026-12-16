use std::collections::BTreeMap;

use acloud_core::chat::OneTimeKey;
use axum::Json;
use axum::extract::{Query, State};
use serde::Deserialize;
use serde_json::{Map, Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::ids;
use crate::limits::Bucket;
use crate::state::Matrix;
use crate::sync::positions::Positions;

const MAX_CLAIMS: usize = 500;
const MAX_QUERIED_USERS: usize = 500;

#[derive(Deserialize)]
pub struct Upload {
    device_keys: Option<Value>,
    one_time_keys: Option<Map<String, Value>>,
    fallback_keys: Option<Map<String, Value>>,
}

#[derive(Deserialize)]
pub struct KeyQuery {
    #[serde(default)]
    device_keys: BTreeMap<String, Vec<String>>,
}

#[derive(Deserialize)]
pub struct Claim {
    #[serde(default)]
    one_time_keys: BTreeMap<String, BTreeMap<String, String>>,
}

#[derive(Deserialize)]
pub struct Changes {
    from: String,
    to: String,
}

fn split_key(name: &str, value: &Value) -> ApiResult<OneTimeKey> {
    let (algorithm, key_id) = name
        .split_once(':')
        .ok_or_else(|| ApiError::bad_json("Key names look like algorithm:id"))?;
    Ok(OneTimeKey {
        algorithm: algorithm.to_owned(),
        key_id: key_id.to_owned(),
        key: value.clone(),
    })
}

fn check_device_keys(session: &Session, keys: &Value) -> ApiResult<()> {
    let user = keys.get("user_id").and_then(Value::as_str);
    let device = keys.get("device_id").and_then(Value::as_str);
    if user != Some(session.mxid.as_str()) || device != Some(session.device_id.as_str()) {
        return Err(ApiError::bad_json(
            "Device keys must name your own user and device",
        ));
    }
    Ok(())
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
    if let Some(keys) = &body.device_keys {
        check_device_keys(&session, keys)?;
        chat.upload_device_keys(session.user_id, &session.device_id, keys)
            .await?;
    }
    if let Some(fallback) = &body.fallback_keys {
        let keys: Vec<OneTimeKey> = fallback
            .iter()
            .map(|(name, key)| split_key(name, key))
            .collect::<ApiResult<_>>()?;
        chat.set_fallback_keys(session.user_id, &session.device_id, &keys)
            .await?;
    }
    if let Some(one_time) = &body.one_time_keys {
        let keys: Vec<OneTimeKey> = one_time
            .iter()
            .map(|(name, key)| split_key(name, key))
            .collect::<ApiResult<_>>()?;
        chat.upload_one_time_keys(session.user_id, &session.device_id, &keys)
            .await?;
    }
    let counts = chat
        .one_time_key_counts(session.user_id, &session.device_id)
        .await?;
    matrix
        .audit_session(
            &session,
            "chat.keys.upload",
            "chat_device",
            &session.device_id,
            &[],
        )
        .await;
    Ok(Json(json!({ "one_time_key_counts": counts })))
}

fn with_signatures(
    mut keys: Value,
    key_id: &str,
    rows: &[acloud_core::chat::KeySignature],
    names: &std::collections::HashMap<i64, String>,
) -> Value {
    if let Some(object) = keys.as_object_mut() {
        let slot = object.entry("signatures").or_insert_with(|| json!({}));
        for row in rows.iter().filter(|row| row.target_key_id == key_id) {
            if let (Some(signer), Some(map)) =
                (names.get(&row.signer_user_id), slot.as_object_mut())
            {
                map.entry(signer.clone())
                    .or_insert_with(|| json!({}))
                    .as_object_mut()
                    .map(|inner| inner.insert(row.signer_key_id.clone(), json!(row.signature)));
            }
        }
    }
    keys
}

fn first_key_id(key: &Value) -> String {
    key.get("keys")
        .and_then(Value::as_object)
        .and_then(|keys| keys.keys().next())
        .and_then(|name| name.split_once(':').map(|(_, id)| id.to_owned()))
        .unwrap_or_default()
}

pub async fn query(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<KeyQuery>,
) -> ApiResult {
    if body.device_keys.len() > MAX_QUERIED_USERS {
        return Err(ApiError::too_large("Too many users in one query"));
    }
    let chat = &matrix.cloud.chat;
    let server = matrix.server_name().await?;
    let mut out = json!({ "device_keys": {}, "master_keys": {}, "self_signing_keys": {}, "user_signing_keys": {}, "failures": {} });
    for (mxid, wanted) in &body.device_keys {
        let Some(name) = ids::local_username(mxid, &server) else {
            continue;
        };
        let Some((user_id, _)) = chat.user_ids_of(&[name]).await?.into_iter().next() else {
            continue;
        };
        let only = (!wanted.is_empty()).then_some(wanted.as_slice());
        let signatures = chat.signatures_for(user_id).await?;
        let signers: Vec<i64> = signatures.iter().map(|row| row.signer_user_id).collect();
        let names = matrix.mxids(&signers).await?;
        let mut devices = Map::new();
        for device in chat.device_keys(user_id, only).await? {
            let mut keys = with_signatures(device.keys, &device.device_id, &signatures, &names);
            if let Some(object) = keys.as_object_mut() {
                object.insert(
                    "unsigned".to_owned(),
                    json!({ "device_display_name": device.display_name }),
                );
            }
            devices.insert(device.device_id, keys);
        }
        out["device_keys"][mxid] = Value::Object(devices);
        for (kind, key) in chat.cross_signing_keys(user_id).await? {
            let section = format!("{kind}_keys");
            if kind == "user_signing" && user_id != session.user_id {
                continue;
            }
            let id = first_key_id(&key);
            out[&section][mxid] = with_signatures(key, &id, &signatures, &names);
        }
    }
    Ok(Json(out))
}

pub async fn claim(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<Claim>,
) -> ApiResult {
    let total: usize = body.one_time_keys.values().map(BTreeMap::len).sum();
    if total > MAX_CLAIMS {
        return Err(ApiError::too_large("Too many devices in one claim"));
    }
    matrix
        .limits
        .hit(Bucket::KeyClaim, &session.user_id.to_string())?;
    let chat = &matrix.cloud.chat;
    let server = matrix.server_name().await?;
    let mut claimed = Map::new();
    for (mxid, devices) in &body.one_time_keys {
        let Some(name) = ids::local_username(mxid, &server) else {
            continue;
        };
        let Some((user_id, _)) = chat.user_ids_of(&[name]).await?.into_iter().next() else {
            continue;
        };
        let mut per_device = Map::new();
        for (device, algorithm) in devices {
            if let Some(key) = chat.claim_key(user_id, device, algorithm).await? {
                if key.is_fallback {
                    tracing::info!(user = %mxid, device = %device, "one-time keys exhausted, handed out the fallback key");
                }
                per_device.insert(
                    device.clone(),
                    json!({ format!("{}:{}", key.algorithm, key.key_id): key.key }),
                );
            }
        }
        claimed.insert(mxid.clone(), Value::Object(per_device));
    }
    Ok(Json(json!({ "one_time_keys": claimed, "failures": {} })))
}

pub async fn changes(
    State(matrix): State<Matrix>,
    session: Session,
    Query(range): Query<Changes>,
) -> ApiResult {
    let from = Positions::parse(&range.from)?;
    let to = Positions::parse(&range.to)?;
    let changed =
        crate::sync::pieces::device_lists(&matrix, &session, from.device_lists, to.device_lists)
            .await?;
    Ok(Json(json!({ "changed": changed, "left": [] })))
}
