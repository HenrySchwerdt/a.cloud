use std::collections::HashMap;

use acloud_api::{ChatCallState, ChatMember, ChatRoomDetail, ChatThread};
use acloud_core::Cloud;
use acloud_core::chat::{Direction, Membership, RelationQuery, StoredEvent, View};
use acloud_matrix::Matrix;
use serde_json::Value;

use super::messages::{self, Context, Mode};
use super::names::{Names, senders};
use super::rooms::{joined_members, state_content, text_in};

const WINDOW: i64 = 80;
const THREAD_WINDOW: i64 = 300;
pub const CALL_MEMBER: &str = "org.matrix.msc3401.call.member";

fn level_of(levels: &Value, mxid: &str) -> i64 {
    levels
        .get("users")
        .and_then(|users| users.get(mxid))
        .and_then(Value::as_i64)
        .or_else(|| levels.get("users_default").and_then(Value::as_i64))
        .unwrap_or(0)
}

fn permissions(state: &[StoredEvent], viewer: &str) -> (bool, bool) {
    let creator = state
        .iter()
        .any(|event| event.event_type == "m.room.create" && event.sender == viewer);
    if creator {
        return (true, true);
    }
    let levels = state_content(state, "m.room.power_levels")
        .cloned()
        .unwrap_or(Value::Null);
    let mine = level_of(&levels, viewer);
    let needed = levels
        .get("events")
        .and_then(|events| events.get("m.room.message"))
        .and_then(Value::as_i64)
        .or_else(|| levels.get("events_default").and_then(Value::as_i64))
        .unwrap_or(0);
    let invite = levels.get("invite").and_then(Value::as_i64).unwrap_or(0);
    (mine >= needed, mine >= invite)
}

fn members_of(state: &[StoredEvent], names: &Names) -> Vec<ChatMember> {
    let levels = state_content(state, "m.room.power_levels")
        .cloned()
        .unwrap_or(Value::Null);
    let creators: Vec<&str> = state
        .iter()
        .filter(|event| event.event_type == "m.room.create")
        .map(|event| event.sender.as_str())
        .collect();
    let mut found: Vec<ChatMember> = state
        .iter()
        .filter(|event| event.event_type == "m.room.member")
        .filter_map(|event| {
            let membership = event.content.get("membership")?.as_str()?;
            let mxid = event.state_key.clone()?;
            matches!(membership, "join" | "invite").then(|| ChatMember {
                username: Names::username(&mxid),
                name: names.name(&mxid),
                membership: membership.to_owned(),
                power: if creators.contains(&mxid.as_str()) {
                    100
                } else {
                    level_of(&levels, &mxid)
                },
                user_id: mxid,
            })
        })
        .collect();
    found.sort_by(|a, b| {
        a.membership
            .cmp(&b.membership)
            .then(a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    found
}

async fn seen_by(
    cloud: &Cloud,
    room: &str,
    user_id: i64,
    viewer: &str,
    last_own: Option<&StoredEvent>,
    names: &Names,
) -> acloud_core::Result<Vec<String>> {
    let Some(last) = last_own else {
        return Ok(Vec::new());
    };
    let mut who = Vec::new();
    for receipt in cloud.chat.room_receipts(room, user_id).await? {
        if receipt.receipt_type != "m.read" {
            continue;
        }
        let Ok(read) = cloud.chat.event(room, user_id, &receipt.event_id).await else {
            continue;
        };
        let reader = cloud.chat.usernames(&[receipt.user_id]).await?;
        let Some((_, username)) = reader.first() else {
            continue;
        };
        let mxid = format!("@{}:", username.to_lowercase());
        if read.stream_pos >= last.stream_pos && !viewer.starts_with(&mxid) {
            who.push(names.name(&mxid));
        }
    }
    Ok(who)
}

async fn first_unread(
    cloud: &Cloud,
    room: &str,
    user_id: i64,
    shown: &[acloud_api::ChatMessage],
) -> Option<String> {
    let marker = cloud
        .chat
        .account_data(user_id, Some(room), "m.fully_read")
        .await
        .ok()??;
    let id = marker.get("event_id")?.as_str()?;
    let at = shown.iter().position(|message| message.id == id)?;
    shown
        .iter()
        .skip(at + 1)
        .find(|message| !message.own && message.kind != "state")
        .map(|message| message.id.clone())
}

async fn extra_events(
    cloud: &Cloud,
    room: &str,
    user_id: i64,
    events: &[StoredEvent],
) -> HashMap<String, StoredEvent> {
    let mut found: HashMap<String, StoredEvent> = events
        .iter()
        .map(|event| (event.event_id.clone(), event.clone()))
        .collect();
    let wanted: Vec<String> = events
        .iter()
        .filter_map(|event| {
            event
                .content
                .get("m.relates_to")?
                .get("m.in_reply_to")?
                .get("event_id")?
                .as_str()
                .map(str::to_owned)
        })
        .filter(|id| !found.contains_key(id))
        .take(20)
        .collect();
    for id in wanted {
        if let Ok(event) = cloud.chat.event(room, user_id, &id).await {
            found.insert(id, event);
        }
    }
    found
}

pub struct Open<'a> {
    pub matrix: &'a Matrix,
    pub user_id: i64,
    pub viewer: &'a str,
    pub calls: bool,
    pub thread: Option<&'a str>,
}

pub async fn detail(open: &Open<'_>, room: &str) -> acloud_core::Result<ChatRoomDetail> {
    let cloud = &open.matrix.cloud;
    match cloud.chat.view(room, open.user_id).await? {
        View::Joined => {}
        View::Invited => return invitation(open, room).await,
        _ => return Err(acloud_core::Error::NotFound),
    }
    let state = cloud.chat.state(room, open.user_id).await?;
    let window = cloud
        .chat
        .timeline(room, open.user_id, Direction::Backward, None, None, WINDOW)
        .await?;
    let mut events = window.events;
    events.reverse();
    let names = Names::load(cloud, senders(&state).into_iter().chain(senders(&events))).await?;
    let extra = extra_events(cloud, room, open.user_id, &events).await;
    let ctx = Context {
        viewer: open.viewer,
        names: &names,
        extra: &extra,
    };
    let shown = messages::build(&events, &ctx, &Mode::Main);
    let thread = match open.thread {
        Some(root) => thread_of(open, room, root, &names).await?,
        None => None,
    };
    let last_own = events
        .iter()
        .rev()
        .find(|event| event.sender == open.viewer && event.event_type == "m.room.message");
    let (can_send, can_invite) = permissions(&state, open.viewer);
    let encrypted = state_content(&state, "m.room.encryption").is_some();
    let kind = cloud.chat.room(room).await?.kind.as_str().to_owned();
    let typing = open
        .matrix
        .typing_in(room)
        .iter()
        .filter(|who| who.as_str() != open.viewer)
        .map(|who| names.name(who))
        .collect();
    Ok(ChatRoomDetail {
        id: room.to_owned(),
        name: title_for_detail(&state, &names, open.viewer),
        topic: text_in(&state, "m.room.topic", "topic"),
        kind,
        encrypted,
        can_send: can_send && !encrypted,
        can_invite,
        members: members_of(&state, &names),
        has_more: window.has_more,
        seen_by: seen_by(cloud, room, open.user_id, open.viewer, last_own, &names).await?,
        first_unread: first_unread(cloud, room, open.user_id, &shown).await,
        messages: shown,
        thread,
        typing,
        call: call_state(&state, open.calls),
    })
}

fn title_for_detail(state: &[StoredEvent], names: &Names, viewer: &str) -> String {
    let named = text_in(state, "m.room.name", "name");
    if !named.is_empty() {
        return named;
    }
    let others: Vec<String> = joined_members(state, Membership::Join)
        .iter()
        .filter_map(|event| event.state_key.as_deref())
        .filter(|key| *key != viewer)
        .take(3)
        .map(|mxid| names.name(mxid))
        .collect();
    others.join(", ")
}

fn call_state(state: &[StoredEvent], available: bool) -> ChatCallState {
    let now = acloud_core::secret::unix_now().saturating_mul(1000);
    let active = state.iter().any(|event| {
        let expires = event
            .content
            .get("expires")
            .and_then(Value::as_i64)
            .unwrap_or(0);
        event.event_type == CALL_MEMBER
            && event
                .content
                .as_object()
                .is_some_and(|content| !content.is_empty())
            && event.origin_server_ts.saturating_add(expires) > now
    });
    ChatCallState {
        available,
        active,
        code: None,
    }
}

async fn thread_of(
    open: &Open<'_>,
    room: &str,
    root: &str,
    names: &Names,
) -> acloud_core::Result<Option<ChatThread>> {
    let cloud = &open.matrix.cloud;
    let Ok(root_event) = cloud.chat.event(room, open.user_id, root).await else {
        return Ok(None);
    };
    let replies = cloud
        .chat
        .relations(&RelationQuery {
            room_id: room.to_owned(),
            user_id: open.user_id,
            target: root.to_owned(),
            rel_type: Some("m.thread".to_owned()),
            event_type: None,
            backward: false,
            from: None,
            to: None,
            limit: 100,
            recurse: false,
        })
        .await?;
    let first = replies
        .events
        .first()
        .map_or(root_event.stream_pos, |event| event.stream_pos);
    let span = cloud
        .chat
        .timeline(
            room,
            open.user_id,
            Direction::Forward,
            Some(first.min(root_event.stream_pos) - 1),
            None,
            THREAD_WINDOW,
        )
        .await?
        .events;
    let mut all = vec![root_event];
    all.extend(replies.events);
    all.extend(span);
    all.sort_by_key(|event| event.stream_pos);
    all.dedup_by_key(|event| event.event_id.clone());
    let extra = extra_events(cloud, room, open.user_id, &all).await;
    let ctx = Context {
        viewer: open.viewer,
        names,
        extra: &extra,
    };
    let mut built = messages::build(&all, &ctx, &Mode::Thread(root));
    let position = built.iter().position(|message| message.id == root);
    Ok(position.map(|at| {
        let head = built.remove(at);
        ChatThread {
            root: head,
            replies: built,
        }
    }))
}

async fn invitation(open: &Open<'_>, room: &str) -> acloud_core::Result<ChatRoomDetail> {
    let cloud = &open.matrix.cloud;
    let state = cloud.chat.stripped_state(room, open.user_id).await?;
    let names = Names::load(cloud, senders(&state)).await?;
    Ok(ChatRoomDetail {
        id: room.to_owned(),
        name: title_for_detail(&state, &names, open.viewer),
        topic: text_in(&state, "m.room.topic", "topic"),
        kind: cloud.chat.room(room).await?.kind.as_str().to_owned(),
        encrypted: state_content(&state, "m.room.encryption").is_some(),
        can_send: false,
        can_invite: false,
        members: Vec::new(),
        messages: Vec::new(),
        has_more: false,
        thread: None,
        typing: Vec::new(),
        seen_by: Vec::new(),
        first_unread: None,
        call: ChatCallState {
            available: false,
            active: false,
            code: None,
        },
    })
}
