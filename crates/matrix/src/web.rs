use axum::extract::{Path, State};
use serde_json::{Value, json};

use crate::create::{self, CreateRoom};
use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::state::Matrix;
use crate::{ephemeral, ids, membership, send};

pub struct Watch(crate::sync::Waiter);

impl Watch {
    pub async fn wait(&self, limit: std::time::Duration) {
        self.0.wait(limit).await;
    }
}

pub struct NewChat {
    pub name: String,
    pub topic: String,
    pub invite: Vec<String>,
    pub direct: bool,
    pub encrypted: bool,
}

fn event_id(body: &Value) -> ApiResult<String> {
    body.get("event_id")
        .and_then(Value::as_str)
        .map(str::to_owned)
        .ok_or_else(|| ApiError::unknown("The server did not return an event id"))
}

impl Matrix {
    pub async fn web_session(&self, user_id: i64, address: &str) -> ApiResult<Session> {
        let user = self.cloud.users.find(user_id).await?;
        let server = self.server_name().await?;
        let username = ids::localpart_of(&user.username);
        Ok(Session {
            user_id,
            device_id: "WEB".to_owned(),
            mxid: ids::mxid(&username, &server),
            username,
            address: address.to_owned(),
            token: String::new(),
        })
    }

    pub async fn web_send(
        &self,
        session: &Session,
        room_id: &str,
        txn: &str,
        content: Value,
    ) -> ApiResult<String> {
        if self
            .cloud
            .chat
            .state_event_for(room_id, session.user_id, "m.room.encryption", "")
            .await?
            .is_some()
        {
            return Err(ApiError::forbidden(
                "Use an encrypted Matrix client for this room",
            ));
        }
        let path = Path((
            room_id.to_owned(),
            "m.room.message".to_owned(),
            txn.to_owned(),
        ));
        let answer = send::send(
            State(self.clone()),
            session.clone(),
            path,
            JsonBody(content),
        )
        .await?;
        event_id(&answer.0)
    }

    pub async fn web_react(
        &self,
        session: &Session,
        room_id: &str,
        txn: &str,
        content: Value,
    ) -> ApiResult<String> {
        let path = Path((room_id.to_owned(), "m.reaction".to_owned(), txn.to_owned()));
        let answer = send::send(
            State(self.clone()),
            session.clone(),
            path,
            JsonBody(content),
        )
        .await?;
        event_id(&answer.0)
    }

    pub async fn web_redact(
        &self,
        session: &Session,
        room_id: &str,
        target: &str,
        txn: &str,
    ) -> ApiResult<String> {
        let path = Path((room_id.to_owned(), target.to_owned(), txn.to_owned()));
        let body: send::Redaction = serde_json::from_value(json!({}))
            .map_err(|error| ApiError::unknown(error.to_string()))?;
        let answer =
            send::redact(State(self.clone()), session.clone(), path, JsonBody(body)).await?;
        event_id(&answer.0)
    }

    pub async fn web_create(&self, session: &Session, chat: NewChat) -> ApiResult<String> {
        let mut body: CreateRoom = serde_json::from_value(json!({
            "name": chat.name,
            "topic": chat.topic,
            "invite": chat.invite,
            "is_direct": chat.direct,
        }))
        .map_err(|error| ApiError::bad_json(error.to_string()))?;
        body.web_encrypted = Some(chat.encrypted);
        let answer = create::create(State(self.clone()), session.clone(), JsonBody(body)).await?;
        answer
            .0
            .get("room_id")
            .and_then(Value::as_str)
            .map(str::to_owned)
            .ok_or_else(|| ApiError::unknown("The server did not return a room id"))
    }

    pub async fn web_invite(&self, session: &Session, room_id: &str, mxid: &str) -> ApiResult<()> {
        let body = serde_json::from_value(json!({ "user_id": mxid }))
            .map_err(|error| ApiError::bad_json(error.to_string()))?;
        membership::invite(
            State(self.clone()),
            session.clone(),
            Path(room_id.to_owned()),
            JsonBody(body),
        )
        .await
        .map(|_| ())
    }

    pub async fn web_join(&self, session: &Session, room_id: &str) -> ApiResult<()> {
        membership::join(
            State(self.clone()),
            session.clone(),
            Path(room_id.to_owned()),
        )
        .await
        .map(|_| ())
    }

    pub async fn web_leave(&self, session: &Session, room_id: &str) -> ApiResult<()> {
        let body = serde_json::from_value(json!({}))
            .map_err(|error| ApiError::bad_json(error.to_string()))?;
        membership::leave(
            State(self.clone()),
            session.clone(),
            Path(room_id.to_owned()),
            JsonBody(body),
        )
        .await
        .map(|_| ())
    }

    pub async fn web_typing(
        &self,
        session: &Session,
        room_id: &str,
        typing: bool,
    ) -> ApiResult<()> {
        let body = serde_json::from_value(json!({ "typing": typing, "timeout": 8000 }))
            .map_err(|error| ApiError::bad_json(error.to_string()))?;
        ephemeral::typing(
            State(self.clone()),
            session.clone(),
            Path((room_id.to_owned(), session.mxid.clone())),
            JsonBody(body),
        )
        .await
        .map(|_| ())
    }

    pub async fn web_read(&self, session: &Session, room_id: &str, event: &str) -> ApiResult<()> {
        let body = serde_json::from_value(json!({ "m.fully_read": event, "m.read": event }))
            .map_err(|error| ApiError::bad_json(error.to_string()))?;
        ephemeral::read_markers(
            State(self.clone()),
            session.clone(),
            Path(room_id.to_owned()),
            JsonBody(body),
        )
        .await
        .map(|_| ())
    }

    pub async fn web_call_member(
        &self,
        session: &Session,
        room_id: &str,
        livekit_alias: &str,
        join: bool,
    ) -> ApiResult<()> {
        let key = format!("_{}_{}", session.mxid, session.device_id);
        let content = if join {
            json!({
                "application": "m.call",
                "call_id": "",
                "scope": "m.room",
                "device_id": session.device_id,
                "expires": 14_400_000,
                "focus_active": { "type": "livekit", "focus_selection": "oldest_membership" },
                "foci_preferred": [{
                    "type": "livekit",
                    "livekit_alias": livekit_alias,
                    "livekit_service_url": format!("{}/livekit", self.config.base_url()),
                }],
            })
        } else {
            json!({})
        };
        let path = Path((
            room_id.to_owned(),
            "org.matrix.msc3401.call.member".to_owned(),
            key,
        ));
        crate::room_api::set_state(
            State(self.clone()),
            session.clone(),
            path,
            JsonBody(content),
        )
        .await
        .map(|_| ())
    }

    pub fn watch(&self, user_id: i64) -> Watch {
        self.start_hub();
        Watch(self.hub.register(user_id))
    }

    pub fn typing_in(&self, room_id: &str) -> Vec<String> {
        self.typing.users(room_id)
    }
}
