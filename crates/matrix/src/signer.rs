use acloud_core::chat::{NewEvent, RoomHead};
use ruma::canonical_json::redact;
use ruma::room_version_rules::RoomVersionRules;
use ruma::signatures::{Ed25519KeyPair, hash_and_sign_event, reference_hash};
use ruma::{CanonicalJsonObject, RoomVersionId};
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};

const PKCS8_PREFIX: [u8; 16] = [
    0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
];

pub struct Signer {
    pair: Ed25519KeyPair,
}

pub struct Draft {
    pub event_type: String,
    pub state_key: Option<String>,
    pub sender: String,
    pub content: Value,
}

pub fn rules_of(version: &str) -> ApiResult<RoomVersionRules> {
    RoomVersionId::try_from(version)
        .ok()
        .and_then(|id| id.rules())
        .ok_or_else(|| ApiError::unknown("Unsupported room version"))
}

pub fn canonical_object(value: Value) -> ApiResult<CanonicalJsonObject> {
    serde_json::from_value(value)
        .map_err(|error| ApiError::bad_json(format!("Not canonical JSON: {error}")))
}

impl Signer {
    pub fn from_seed(key_id: &str, seed: &[u8; 32]) -> ApiResult<Self> {
        let mut document = PKCS8_PREFIX.to_vec();
        document.extend_from_slice(seed);
        let version = key_id.strip_prefix("ed25519:").unwrap_or(key_id).to_owned();
        let pair = Ed25519KeyPair::from_der(&document, version)
            .map_err(|error| ApiError::unknown(format!("Bad signing key: {error}")))?;
        Ok(Self { pair })
    }

    pub fn assemble(
        &self,
        server: &str,
        version: &str,
        head: &RoomHead,
        draft: &Draft,
        auth_events: Vec<String>,
        origin_server_ts: i64,
    ) -> ApiResult<NewEvent> {
        let rules = rules_of(version)?;
        let is_create = draft.event_type == "m.room.create";
        let mut object = json!({
            "type": draft.event_type,
            "sender": draft.sender,
            "content": draft.content,
            "origin_server_ts": origin_server_ts,
            "depth": head.next_depth(),
            "auth_events": if is_create { Vec::new() } else { auth_events.clone() },
            "prev_events": head.head_event_id.iter().collect::<Vec<_>>(),
        });
        if let Some(map) = object.as_object_mut() {
            if !is_create {
                map.insert("room_id".to_owned(), Value::String(head.room_id.clone()));
            }
            if let Some(state_key) = &draft.state_key {
                map.insert("state_key".to_owned(), Value::String(state_key.clone()));
            }
        }
        let size = serde_json::to_string(&object).map_or(0, |text| text.len());
        if size > acloud_core::chat::MAX_EVENT_BYTES {
            return Err(ApiError::too_large("The event is larger than 64 KiB"));
        }
        let mut canonical = canonical_object(object)?;
        hash_and_sign_event(server, &self.pair, &mut canonical, &rules.redaction)
            .map_err(|error| ApiError::unknown(format!("Signing failed: {error}")))?;
        let hash = reference_hash(&canonical, &rules)
            .map_err(|error| ApiError::unknown(format!("Hashing failed: {error}")))?;
        let text = serde_json::to_string(&canonical)
            .map_err(|error| ApiError::unknown(error.to_string()))?;
        Ok(NewEvent {
            event_id: format!("${hash}"),
            event_type: draft.event_type.clone(),
            state_key: draft.state_key.clone(),
            sender: draft.sender.clone(),
            origin_server_ts,
            depth: head.next_depth(),
            prev_event: head.head_event_id.clone(),
            auth_events: if is_create { Vec::new() } else { auth_events },
            content: draft.content.clone(),
            canonical: text,
            txn: None,
            member: None,
            redaction: None,
            notifications: Vec::new(),
        })
    }
}

pub fn prune(canonical: &str, version: &str) -> ApiResult<(String, Value)> {
    let rules = rules_of(version)?;
    let value: Value =
        serde_json::from_str(canonical).map_err(|error| ApiError::unknown(error.to_string()))?;
    let pruned = redact(canonical_object(value)?, &rules.redaction, None)
        .map_err(|error| ApiError::unknown(format!("Redaction failed: {error}")))?;
    let content = pruned
        .get("content")
        .and_then(|content| serde_json::to_value(content).ok())
        .unwrap_or_else(|| json!({}));
    let text =
        serde_json::to_string(&pruned).map_err(|error| ApiError::unknown(error.to_string()))?;
    Ok((text, content))
}
