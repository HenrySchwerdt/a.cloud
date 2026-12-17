use axum::extract::{Path, Query, State};
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::state::Matrix;
use crate::{membership, push_rules, room_api};

const POWER_LEVELS: &str = "m.room.power_levels";

pub fn level_of(role: &str) -> Option<i64> {
    match role {
        "member" => Some(0),
        "moderator" => Some(50),
        "admin" => Some(100),
        _ => None,
    }
}

fn bad(error: serde_json::Error) -> ApiError {
    ApiError::bad_json(error.to_string())
}

impl Matrix {
    pub async fn web_state(
        &self,
        session: &Session,
        room_id: &str,
        kind: &str,
        content: Value,
    ) -> ApiResult<()> {
        let path = Path((room_id.to_owned(), kind.to_owned(), String::new()));
        room_api::set_state(
            State(self.clone()),
            session.clone(),
            path,
            JsonBody(content),
        )
        .await
        .map(|_| ())
    }

    pub async fn web_moderate(
        &self,
        session: &Session,
        room_id: &str,
        mxid: &str,
        action: &str,
    ) -> ApiResult<()> {
        let target = serde_json::from_value(json!({ "user_id": mxid })).map_err(bad)?;
        let (state, who, room) = (
            State(self.clone()),
            session.clone(),
            Path(room_id.to_owned()),
        );
        match action {
            "kick" => membership::kick(state, who, room, JsonBody(target)).await,
            "ban" => membership::ban(state, who, room, JsonBody(target)).await,
            "unban" => membership::unban(state, who, room, JsonBody(target)).await,
            _ => return Err(ApiError::invalid_param("Unknown moderation action")),
        }
        .map(|_| ())
    }

    pub async fn web_role(
        &self,
        session: &Session,
        room_id: &str,
        mxid: &str,
        level: i64,
    ) -> ApiResult<()> {
        let current = self
            .cloud
            .chat
            .state_event_for(room_id, session.user_id, POWER_LEVELS, "")
            .await?
            .ok_or_else(|| ApiError::not_found("The room has no power levels"))?;
        let mut content = current.content;
        let users = content
            .as_object_mut()
            .ok_or_else(|| ApiError::unknown("Unreadable power levels"))?
            .entry("users")
            .or_insert_with(|| json!({}));
        if let Some(map) = users.as_object_mut() {
            if level == 0 {
                map.remove(mxid);
            } else {
                map.insert(mxid.to_owned(), json!(level));
            }
        }
        self.web_state(session, room_id, POWER_LEVELS, content)
            .await
    }

    pub async fn web_notification_mode(
        &self,
        session: &Session,
        room_id: &str,
        mode: &str,
    ) -> ApiResult<()> {
        let mute = format!("acloud-mute-{room_id}");
        let quiet = format!("acloud-quiet-{room_id}");
        for (kind, id) in [("override", &mute), ("room", &quiet)] {
            let path = Path(("global".to_owned(), kind.to_owned(), id.clone()));
            let _ = push_rules::remove(State(self.clone()), session.clone(), path).await;
        }
        let rule = match mode {
            "all" => return Ok(()),
            "mentions" => ("room", quiet, json!({ "actions": [] })),
            "mute" => (
                "override",
                mute,
                json!({
                    "actions": [],
                    "conditions": [{ "kind": "event_match", "key": "room_id", "pattern": room_id }],
                }),
            ),
            _ => return Err(ApiError::invalid_param("Unknown notification mode")),
        };
        let placement = Query(serde_json::from_value(json!({})).map_err(bad)?);
        let path = Path(("global".to_owned(), rule.0.to_owned(), rule.1));
        push_rules::put(
            State(self.clone()),
            session.clone(),
            path,
            placement,
            JsonBody(rule.2),
        )
        .await
        .map(|_| ())
    }

    pub async fn notification_mode(&self, user_id: i64, room_id: &str) -> String {
        let stored = self
            .cloud
            .chat
            .account_data(user_id, None, "m.push_rules")
            .await
            .ok()
            .flatten();
        let has = |kind: &str, id: String| {
            stored
                .as_ref()
                .and_then(|data| data["global"][kind].as_array())
                .is_some_and(|list| list.iter().any(|rule| rule["rule_id"] == id.as_str()))
        };
        if has("override", format!("acloud-mute-{room_id}")) {
            "mute"
        } else if has("room", format!("acloud-quiet-{room_id}")) {
            "mentions"
        } else {
            "all"
        }
        .to_owned()
    }
}
