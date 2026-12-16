use std::collections::BTreeMap;
use std::time::{Duration, Instant};

use acloud_core::chat::{Membership, RoomListItem, StoredEvent};
use axum::Json;
use axum::extract::{Query, State};
use serde::Deserialize;
use serde_json::{Value, json};

use super::pieces::{self, Slice};
use super::positions::Positions;
use crate::engine::now_ms;
use crate::error::ApiResult;
use crate::extract::Session;
use crate::render;
use crate::send::token;
use crate::state::Matrix;

const MAX_TIMEOUT_MS: u64 = 30_000;
const DEFAULT_LIMIT: i64 = 20;

#[derive(Deserialize)]
pub struct SyncQuery {
    since: Option<String>,
    timeout: Option<u64>,
    filter: Option<String>,
    full_state: Option<bool>,
}

struct Round<'a> {
    matrix: &'a Matrix,
    session: &'a Session,
    since: Option<Positions>,
    current: Positions,
    limit: i64,
    initial: bool,
}

fn filter_limit(filter: Option<&str>) -> i64 {
    filter
        .and_then(|text| serde_json::from_str::<Value>(text).ok())
        .and_then(|value| {
            value
                .pointer("/room/timeline/limit")
                .and_then(Value::as_i64)
        })
        .unwrap_or(DEFAULT_LIMIT)
        .clamp(1, 100)
}

fn timeline_json(slice: &Slice) -> Value {
    let mut timeline = json!({ "events": render::events(&slice.events), "limited": slice.limited });
    if let (Some(first), Some(object)) = (slice.events.first(), timeline.as_object_mut()) {
        object.insert("prev_batch".to_owned(), json!(token(first.stream_pos)));
    }
    timeline
}

impl Round<'_> {
    async fn joined(
        &self,
        item: &RoomListItem,
        unread: (i64, i64),
        receipts: Option<&Value>,
        account: Vec<Value>,
    ) -> ApiResult<Value> {
        let chat = &self.matrix.cloud.chat;
        let user = self.session.user_id;
        let fresh = self.initial
            || self
                .since
                .is_none_or(|since| item.membership_pos > since.events);
        let since = if fresh {
            None
        } else {
            self.since.map(|since| since.events)
        };
        let slice = pieces::slice(
            chat,
            &item.room_id,
            user,
            since,
            self.current.events,
            self.limit,
        )
        .await?;
        let state: Vec<StoredEvent> = match (since, slice.events.first()) {
            (None, _) => chat.state(&item.room_id, user).await?,
            (Some(since), Some(first)) if slice.limited => {
                pieces::state_gap(chat, &item.room_id, user, since, first.stream_pos).await?
            }
            _ => Vec::new(),
        };
        let mut ephemeral = Vec::new();
        if let Some(content) = receipts {
            ephemeral.push(json!({ "type": "m.receipt", "content": content }));
        }
        let typing = self.matrix.typing.users(&item.room_id);
        if fresh
            || !typing.is_empty()
            || self
                .matrix
                .typing
                .changed_since(self.since.map_or(0, |since| since.typing))
                .contains(&item.room_id)
        {
            ephemeral.push(json!({ "type": "m.typing", "content": { "user_ids": typing } }));
        }
        let mut room = json!({
            "timeline": timeline_json(&slice),
            "state": { "events": render::events(&state) },
            "ephemeral": { "events": ephemeral },
            "account_data": { "events": account },
            "unread_notifications": { "notification_count": unread.0, "highlight_count": unread.1 },
        });
        if fresh && let Some(object) = room.as_object_mut() {
            object.insert("summary".to_owned(), self.summary(&item.room_id).await?);
        }
        Ok(room)
    }

    async fn summary(&self, room_id: &str) -> ApiResult<Value> {
        let chat = &self.matrix.cloud.chat;
        let joined = chat.member_user_ids(room_id, Membership::Join).await?;
        let invited = chat.member_user_ids(room_id, Membership::Invite).await?;
        let heroes: Vec<i64> = joined
            .iter()
            .copied()
            .filter(|id| *id != self.session.user_id)
            .take(5)
            .collect();
        let mut names: Vec<String> = self.matrix.mxids(&heroes).await?.into_values().collect();
        names.sort();
        Ok(json!({
            "m.joined_member_count": joined.len(),
            "m.invited_member_count": invited.len(),
            "m.heroes": names,
        }))
    }

    async fn quiet_rooms(
        &self,
        user: i64,
        since: Positions,
        counts: &BTreeMap<String, (i64, i64)>,
        receipts: &BTreeMap<String, Value>,
        account: &pieces::AccountEvents,
        join: &mut serde_json::Map<String, Value>,
    ) -> ApiResult<()> {
        let chat = &self.matrix.cloud.chat;
        let typing_rooms = self.matrix.typing.changed_since(since.typing);
        let mut extra_rooms: Vec<&String> = receipts
            .keys()
            .chain(account.rooms.keys())
            .chain(typing_rooms.iter())
            .collect();
        extra_rooms.sort();
        extra_rooms.dedup();
        let pending: Vec<String> = extra_rooms
            .into_iter()
            .filter(|id| !join.contains_key(*id))
            .cloned()
            .collect();
        for room_id in &pending {
            let item = chat
                .rooms_of_user(user, Some(Membership::Join), 1000, 0)
                .await?
                .into_iter()
                .find(|room| &room.room_id == room_id);
            if let Some(item) = item {
                let unread = counts.get(room_id).copied().unwrap_or((0, 0));
                let ephemeral = receipts.get(room_id);
                let room_account = account.rooms.get(room_id).cloned().unwrap_or_default();
                let mut quiet = Round {
                    initial: false,
                    since: self.since,
                    ..*self
                };
                quiet.current.events = quiet.since.map_or(0, |found| found.events);
                let built = quiet.joined(&item, unread, ephemeral, room_account).await?;
                join.insert(room_id.clone(), built);
            }
        }
        Ok(())
    }

    async fn invited(&self, item: &RoomListItem) -> ApiResult<Value> {
        let user = self.session.user_id;
        let stripped = self
            .matrix
            .cloud
            .chat
            .stripped_state(&item.room_id, user)
            .await?;
        let events: Vec<Value> = stripped.iter().map(render::stripped).collect();
        Ok(json!({ "invite_state": { "events": events } }))
    }

    async fn left(&self, item: &RoomListItem) -> ApiResult<Value> {
        let slice = pieces::slice(
            &self.matrix.cloud.chat,
            &item.room_id,
            self.session.user_id,
            self.since.map(|found| found.events),
            item.membership_pos,
            self.limit,
        )
        .await?;
        Ok(json!({ "timeline": timeline_json(&slice), "state": { "events": [] } }))
    }

    async fn rooms(&self) -> ApiResult<(Value, bool)> {
        let chat = &self.matrix.cloud.chat;
        let user = self.session.user_id;
        let since = self.since.unwrap_or_default();
        let items = match self.since {
            None => chat.live_rooms_of(user).await?,
            Some(found) => chat.rooms_changed_since(user, found.events).await?,
        };
        let receipts = pieces::receipts_by_room(self.matrix, self.session, since.ephemeral).await?;
        let account = pieces::account_events(self.matrix, self.session, since.ephemeral).await?;
        let counts: BTreeMap<String, (i64, i64)> = chat
            .unread_counts(user)
            .await?
            .into_iter()
            .map(|row| (row.room_id, (row.notification_count, row.highlight_count)))
            .collect();
        let mut join = serde_json::Map::new();
        let mut invite = serde_json::Map::new();
        let mut leave = serde_json::Map::new();
        for item in &items {
            match item.membership.as_str() {
                "join" => {
                    let unread = counts.get(&item.room_id).copied().unwrap_or((0, 0));
                    let room_account = account
                        .rooms
                        .get(&item.room_id)
                        .cloned()
                        .unwrap_or_default();
                    let built = self
                        .joined(item, unread, receipts.get(&item.room_id), room_account)
                        .await?;
                    join.insert(item.room_id.clone(), built);
                }
                "invite" => {
                    invite.insert(item.room_id.clone(), self.invited(item).await?);
                }
                _ => {
                    leave.insert(item.room_id.clone(), self.left(item).await?);
                }
            }
        }
        self.quiet_rooms(user, since, &counts, &receipts, &account, &mut join)
            .await?;
        let empty = join.is_empty() && invite.is_empty() && leave.is_empty();
        Ok((
            json!({ "join": join, "invite": invite, "leave": leave }),
            empty,
        ))
    }
}

async fn assemble(
    matrix: &Matrix,
    session: &Session,
    since: Option<Positions>,
    limit: i64,
    full: bool,
) -> ApiResult<(Value, bool)> {
    let since_td = since.map_or(0, |found| found.to_device);
    let (to_device, td) = pieces::to_device(matrix, session, since_td).await?;
    let current = Positions::current(&matrix.cloud.chat, td, now_ms()).await?;
    let round = Round {
        matrix,
        session,
        since,
        current,
        limit,
        initial: since.is_none() || full,
    };
    let (rooms, rooms_empty) = round.rooms().await?;
    let account =
        pieces::account_events(matrix, session, since.map_or(0, |found| found.ephemeral)).await?;
    let changed = match since {
        Some(found) => {
            pieces::device_lists(matrix, session, found.device_lists, current.device_lists).await?
        }
        None => Vec::new(),
    };
    let (counts, fallback) = pieces::key_counts(matrix, session).await?;
    let quiet =
        rooms_empty && to_device.is_empty() && account.global.is_empty() && changed.is_empty();
    let body = json!({
        "next_batch": current.encode(),
        "rooms": rooms,
        "to_device": { "events": to_device },
        "device_lists": { "changed": changed, "left": [] },
        "device_one_time_keys_count": counts,
        "device_unused_fallback_key_types": fallback,
        "account_data": { "events": account.global },
        "presence": { "events": [] },
    });
    Ok((body, quiet))
}

pub async fn sync(
    State(matrix): State<Matrix>,
    session: Session,
    Query(query): Query<SyncQuery>,
) -> ApiResult {
    matrix.start_hub();
    let since = query.since.as_deref().map(Positions::parse).transpose()?;
    let limit = filter_limit(query.filter.as_deref());
    let deadline =
        Instant::now() + Duration::from_millis(query.timeout.unwrap_or(0).min(MAX_TIMEOUT_MS));
    let waiter = matrix.hub.register(session.user_id);
    loop {
        let (body, quiet) = assemble(
            &matrix,
            &session,
            since,
            limit,
            query.full_state.unwrap_or(false),
        )
        .await?;
        let remaining = deadline.saturating_duration_since(Instant::now());
        if since.is_none() || !quiet || remaining.is_zero() {
            return Ok(Json(body));
        }
        waiter.wait(remaining).await;
    }
}
