use std::sync::Arc;

use acloud_core::chat::{EncryptionPolicy, MemberChange, Membership, NewRoom, RoomHead, RoomKind};
use axum::Json;
use axum::extract::State;
use serde::Deserialize;
use serde_json::{Map, Value, json};

use crate::discovery::ROOM_VERSION;
use crate::engine::{Outgoing, now_ms};
use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::limits::Bucket;
use crate::signer::Draft;
use crate::state::Matrix;

const MEGOLM: &str = "m.megolm.v1.aes-sha2";
const GROUP_POLICY_SETTING: &str = "chat_group_encryption";

#[derive(Deserialize)]
pub struct CreateRoom {
    #[serde(default)]
    invite: Vec<String>,
    #[serde(default)]
    is_direct: bool,
    name: Option<String>,
    topic: Option<String>,
    preset: Option<String>,
    room_version: Option<String>,
    creation_content: Option<Map<String, Value>>,
    #[serde(default)]
    initial_state: Vec<InitialState>,
    power_level_content_override: Option<Map<String, Value>>,
    #[serde(skip)]
    pub(crate) web_encrypted: Option<bool>,
}

#[derive(Deserialize)]
struct InitialState {
    #[serde(rename = "type")]
    event_type: String,
    #[serde(default)]
    state_key: String,
    content: Value,
}

fn power_levels(
    preset: &str,
    invited_direct: Option<&str>,
    overrides: Option<Map<String, Value>>,
) -> Value {
    let mut levels = json!({
        "users": {},
        "events": {
            "m.room.name": 50, "m.room.power_levels": 100, "m.room.history_visibility": 100,
            "m.room.canonical_alias": 50, "m.room.avatar": 50, "m.room.tombstone": 100,
            "m.room.server_acl": 100, "m.room.encryption": 100,
            "org.matrix.msc3401.call.member": 0, "org.matrix.msc3401.call": 0,
        },
        "events_default": 0, "state_default": 50, "ban": 50, "kick": 50, "redact": 50,
        "invite": if preset == "public_chat" { 50 } else { 0 },
    });
    if let (Some(other), Some(users)) = (
        invited_direct,
        levels.get_mut("users").and_then(Value::as_object_mut),
    ) {
        users.insert(other.to_owned(), json!(100));
    }
    if let (Some(extra), Some(object)) = (overrides, levels.as_object_mut()) {
        object.extend(extra);
    }
    levels
}

async fn group_policy(matrix: &Matrix, kind: RoomKind) -> EncryptionPolicy {
    if kind == RoomKind::Dm {
        return EncryptionPolicy::Required;
    }
    matrix
        .cloud
        .settings
        .get(GROUP_POLICY_SETTING)
        .await
        .ok()
        .flatten()
        .and_then(|text| EncryptionPolicy::parse(&text))
        .unwrap_or(EncryptionPolicy::Allowed)
}

fn state_draft(sender: &str, kind: &str, key: &str, content: Value) -> Draft {
    Draft {
        event_type: kind.to_owned(),
        state_key: Some(key.to_owned()),
        sender: sender.to_owned(),
        content,
    }
}

type Invite = (i64, String);

async fn resolve_invites(
    matrix: &Matrix,
    session: &Session,
    body: &CreateRoom,
) -> ApiResult<Vec<Invite>> {
    let mut invites = Vec::new();
    for mxid in &body.invite {
        let (user_id, resolved) = matrix.resolve(mxid).await?;
        if user_id == session.user_id
            || matrix
                .cloud
                .chat
                .is_blocked_between(session.user_id, user_id)
                .await?
        {
            return Err(ApiError::forbidden("You cannot invite this user"));
        }
        invites.push((user_id, resolved));
    }
    Ok(invites)
}

fn empty_keyed(sender: &str, kind: &str, content: Value) -> Outgoing {
    Outgoing::new(state_draft(sender, kind, "", content))
}

fn base_state(
    session: &Session,
    preset: &str,
    direct: Option<&str>,
    body: &CreateRoom,
) -> Vec<Outgoing> {
    let sender = session.mxid.as_str();
    let mut own_join = Outgoing::new(state_draft(
        sender,
        "m.room.member",
        sender,
        json!({ "membership": "join" }),
    ));
    own_join.member = Some(MemberChange {
        user_id: session.user_id,
        membership: Membership::Join,
    });
    let join_rule = if preset == "public_chat" {
        "public"
    } else {
        "invite"
    };
    vec![
        own_join,
        empty_keyed(
            sender,
            "m.room.power_levels",
            power_levels(preset, direct, body.power_level_content_override.clone()),
        ),
        empty_keyed(
            sender,
            "m.room.join_rules",
            json!({ "join_rule": join_rule }),
        ),
        empty_keyed(
            sender,
            "m.room.history_visibility",
            json!({ "history_visibility": "shared" }),
        ),
        empty_keyed(
            sender,
            "m.room.guest_access",
            json!({ "guest_access": "forbidden" }),
        ),
    ]
}

fn naming_state(sender: &str, body: &CreateRoom) -> Vec<Outgoing> {
    let mut plan = Vec::new();
    if let Some(name) = &body.name {
        plan.push(empty_keyed(sender, "m.room.name", json!({ "name": name })));
    }
    if let Some(topic) = &body.topic {
        plan.push(empty_keyed(
            sender,
            "m.room.topic",
            json!({ "topic": topic }),
        ));
    }
    plan
}

impl Matrix {
    pub async fn requires_chat_encryption(&self) -> bool {
        group_policy(self, RoomKind::Group).await == EncryptionPolicy::Required
    }
}

async fn encryption_state(matrix: &Matrix, sender: &str, body: &CreateRoom) -> Option<Outgoing> {
    let wants_encryption =
        body.web_encrypted.unwrap_or(body.is_direct) || matrix.requires_chat_encryption().await;
    let given = body
        .initial_state
        .iter()
        .any(|item| item.event_type == "m.room.encryption");
    (wants_encryption && !given)
        .then(|| empty_keyed(sender, "m.room.encryption", json!({ "algorithm": MEGOLM })))
}

fn invite_state(sender: &str, body: &CreateRoom, invites: Vec<Invite>) -> Vec<Outgoing> {
    invites
        .into_iter()
        .map(|(user_id, resolved)| {
            let mut content = json!({ "membership": "invite" });
            if body.is_direct
                && let Some(object) = content.as_object_mut()
            {
                object.insert("is_direct".to_owned(), Value::Bool(true));
            }
            let mut out = Outgoing::new(state_draft(sender, "m.room.member", &resolved, content));
            out.member = Some(MemberChange {
                user_id,
                membership: Membership::Invite,
            });
            out
        })
        .collect()
}

async fn plan(matrix: &Matrix, session: &Session, body: &CreateRoom) -> ApiResult<Vec<Outgoing>> {
    let preset = body.preset.as_deref().unwrap_or(if body.is_direct {
        "trusted_private_chat"
    } else {
        "private_chat"
    });
    let invites = resolve_invites(matrix, session, body).await?;
    let sender = session.mxid.as_str();
    let direct = body
        .is_direct
        .then(|| invites.first().map(|found| found.1.as_str()))
        .flatten();
    let mut plan = base_state(session, preset, direct, body);
    plan.extend(naming_state(sender, body));
    plan.extend(encryption_state(matrix, sender, body).await);
    plan.extend(body.initial_state.iter().map(|item| {
        Outgoing::new(state_draft(
            sender,
            &item.event_type,
            &item.state_key,
            item.content.clone(),
        ))
    }));
    plan.extend(invite_state(sender, body, invites));
    Ok(plan)
}

fn room_kind(body: &CreateRoom) -> RoomKind {
    let is_space = body
        .creation_content
        .as_ref()
        .and_then(|content| content.get("type"))
        .and_then(Value::as_str)
        == Some("m.space");
    if body.is_direct {
        RoomKind::Dm
    } else if is_space {
        RoomKind::Space
    } else {
        RoomKind::Group
    }
}

fn blank_head(session: &Session, kind: RoomKind) -> RoomHead {
    RoomHead {
        room_id: String::new(),
        room_version: ROOM_VERSION.to_owned(),
        creator_id: Some(session.user_id),
        kind,
        group_id: None,
        team_folder_id: None,
        encryption_policy: EncryptionPolicy::Allowed,
        head_event_id: None,
        depth: 0,
        last_stream_pos: 0,
    }
}

fn require_supported_version(body: &CreateRoom) -> ApiResult<()> {
    if body
        .room_version
        .as_deref()
        .is_some_and(|version| version != ROOM_VERSION)
    {
        return Err(ApiError::new(
            axum::http::StatusCode::BAD_REQUEST,
            "M_UNSUPPORTED_ROOM_VERSION",
            "Only room version 12 is supported",
        ));
    }
    Ok(())
}

fn creation_content(body: &CreateRoom) -> serde_json::Map<String, Value> {
    let mut content = body.creation_content.clone().unwrap_or_default();
    content.remove("creator");
    content.remove("additional_creators");
    content.insert("room_version".to_owned(), json!(ROOM_VERSION));
    content
}

pub async fn create(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<CreateRoom>,
) -> ApiResult {
    matrix
        .limits
        .hit(Bucket::CreateRoom, &session.user_id.to_string())?;
    require_supported_version(&body)?;
    let kind = room_kind(&body);
    let plan = plan(&matrix, &session, &body).await?;
    let content = creation_content(&body);
    let signer = matrix.signer().await?;
    let server = matrix.server_name().await?;
    let blank = blank_head(&session, kind);
    let create_draft = state_draft(&session.mxid, "m.room.create", "", Value::Object(content));
    let create_event = signer.assemble(
        &server,
        ROOM_VERSION,
        &blank,
        &create_draft,
        Vec::new(),
        now_ms(),
    )?;
    let room_id = format!("!{}", create_event.event_id.trim_start_matches('$'));
    let mut tx = matrix
        .cloud
        .chat
        .create_room(&NewRoom {
            room_id: room_id.clone(),
            room_version: ROOM_VERSION.to_owned(),
            creator_id: Some(session.user_id),
            kind,
            group_id: None,
            team_folder_id: None,
            encryption_policy: group_policy(&matrix, kind).await,
        })
        .await?;
    tx.insert(create_event).await?;
    let prepared = crate::engine::Prepared {
        signer: Arc::clone(&signer),
        server: server.clone(),
        notifications: Vec::new(),
    };
    for out in plan {
        if let Err(error) = matrix.append(&mut tx, out, &prepared).await {
            tx.rollback().await?;
            return Err(error);
        }
    }
    tx.commit().await?;
    matrix
        .audit_session(
            &session,
            "chat.room.create",
            "chat_room",
            &room_id,
            &[("kind", kind.as_str())],
        )
        .await;
    Ok(Json(json!({ "room_id": room_id })))
}
