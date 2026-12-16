use acloud_core::chat::{RoomListItem, StoredEvent};
use serde_json::{Value, json};

use crate::error::ApiResult;
use crate::extract::Session;
use crate::render;
use crate::send::token;
use crate::state::Matrix;
use crate::sync::pieces;
use crate::sync::positions::Positions;

pub struct Config {
    pub required_state: Vec<(String, String)>,
    pub timeline_limit: i64,
}

impl Config {
    pub fn parse(value: &Value) -> Self {
        let required_state = value
            .get("required_state")
            .and_then(Value::as_array)
            .map(|pairs| {
                pairs
                    .iter()
                    .filter_map(|pair| {
                        let pair = pair.as_array()?;
                        Some((
                            pair.first()?.as_str()?.to_owned(),
                            pair.get(1)?.as_str()?.to_owned(),
                        ))
                    })
                    .collect()
            })
            .unwrap_or_default();
        let timeline_limit = value
            .get("timeline_limit")
            .and_then(Value::as_i64)
            .unwrap_or(0)
            .clamp(0, 100);
        Self {
            required_state,
            timeline_limit,
        }
    }
}

pub struct Context<'a> {
    pub matrix: &'a Matrix,
    pub session: &'a Session,
    pub since: Option<Positions>,
    pub current: Positions,
    pub direct: &'a std::collections::HashSet<String>,
}

fn wanted(config: &Config, event: &StoredEvent, me: &str, senders: &[&str]) -> bool {
    let key = event.state_key.as_deref().unwrap_or_default();
    config.required_state.iter().any(|(kind, wanted_key)| {
        (kind == "*" || *kind == event.event_type)
            && (wanted_key == "*"
                || wanted_key == key
                || (wanted_key == "$ME" && key == me)
                || (wanted_key == "$LAZY" && senders.contains(&key)))
    })
}

fn display_of(event: &StoredEvent) -> String {
    event
        .content
        .get("displayname")
        .and_then(Value::as_str)
        .map_or_else(
            || event.state_key.clone().unwrap_or_default(),
            str::to_owned,
        )
}

fn joined(state: &[StoredEvent], me: &str) -> Vec<StoredEvent> {
    state
        .iter()
        .filter(|event| {
            event.event_type == "m.room.member"
                && event.content.get("membership").and_then(Value::as_str) == Some("join")
                && event.state_key.as_deref() != Some(me)
        })
        .cloned()
        .collect()
}

fn name_of(state: &[StoredEvent], others: &[StoredEvent]) -> Option<String> {
    let named = state
        .iter()
        .find(|event| event.event_type == "m.room.name")
        .and_then(|event| event.content.get("name").and_then(Value::as_str))
        .filter(|name| !name.is_empty());
    named.map(str::to_owned).or_else(|| {
        (!others.is_empty()).then(|| {
            others
                .iter()
                .take(5)
                .map(display_of)
                .collect::<Vec<_>>()
                .join(", ")
        })
    })
}

impl Context<'_> {
    pub async fn invite(&self, item: &RoomListItem) -> ApiResult<Value> {
        let stripped = self
            .matrix
            .cloud
            .chat
            .stripped_state(&item.room_id, self.session.user_id)
            .await?;
        Ok(json!({
            "initial": true,
            "is_dm": item.kind == "dm" || self.direct.contains(&item.room_id),
            "invite_state": stripped.iter().map(render::stripped).collect::<Vec<_>>(),
            "bump_stamp": item.latest_pos,
        }))
    }

    pub async fn left(&self, item: &RoomListItem) -> ApiResult<Value> {
        let chat = &self.matrix.cloud.chat;
        let slice = pieces::slice(
            chat,
            &item.room_id,
            self.session.user_id,
            self.since.map(|s| s.events),
            item.membership_pos,
            20,
        )
        .await?;
        Ok(json!({
            "initial": false,
            "timeline": render::events(&slice.events),
            "limited": slice.limited,
            "required_state": [],
            "bump_stamp": item.latest_pos,
        }))
    }

    async fn joined_slice(
        &self,
        item: &RoomListItem,
        config: &Config,
        since: Option<i64>,
    ) -> ApiResult<pieces::Slice> {
        if config.timeline_limit == 0 {
            return Ok(pieces::Slice {
                events: Vec::new(),
                limited: false,
            });
        }
        pieces::slice(
            &self.matrix.cloud.chat,
            &item.room_id,
            self.session.user_id,
            since,
            self.current.events,
            config.timeline_limit,
        )
        .await
    }

    pub async fn joined(
        &self,
        item: &RoomListItem,
        config: &Config,
        initial: bool,
        unread: (i64, i64),
    ) -> ApiResult<Value> {
        let chat = &self.matrix.cloud.chat;
        let user = self.session.user_id;
        let since = if initial {
            None
        } else {
            self.since.map(|found| found.events)
        };
        let slice = self.joined_slice(item, config, since).await?;
        let state = chat.state(&item.room_id, user).await?;
        let senders: Vec<&str> = slice
            .events
            .iter()
            .map(|event| event.sender.as_str())
            .collect();
        let required: Vec<StoredEvent> = state
            .iter()
            .filter(|event| since.is_none_or(|pos| event.stream_pos > pos))
            .filter(|event| wanted(config, event, &self.session.mxid, &senders))
            .cloned()
            .collect();
        let others = joined(&state, &self.session.mxid);
        let invited = invited_count(&state);
        let live = since.map_or(0, |_| slice.events.len());
        let mut room = json!({
            "initial": initial,
            "required_state": render::events(&required),
            "timeline": render::events(&slice.events),
            "limited": slice.limited,
            "joined_count": others.len() + 1,
            "invited_count": invited,
            "notification_count": unread.0,
            "highlight_count": unread.1,
            "num_live": live,
            "bump_stamp": item.latest_pos,
            "is_dm": item.kind == "dm" || self.direct.contains(&item.room_id),
        });
        if let Some(object) = room.as_object_mut() {
            if let Some(name) = name_of(&state, &others) {
                object.insert("name".to_owned(), json!(name));
            }
            if let Some(first) = slice.events.first() {
                object.insert("prev_batch".to_owned(), json!(token(first.stream_pos)));
            }
            if initial {
                object.insert("heroes".to_owned(), json!(heroes(&others)));
            }
        }
        Ok(room)
    }
}

fn invited_count(state: &[StoredEvent]) -> usize {
    state
        .iter()
        .filter(|event| {
            event.event_type == "m.room.member"
                && event.content.get("membership").and_then(Value::as_str) == Some("invite")
        })
        .count()
}

fn heroes(others: &[StoredEvent]) -> Vec<Value> {
    others
        .iter()
        .take(5)
        .map(|event| json!({ "user_id": event.state_key, "name": display_of(event) }))
        .collect()
}
