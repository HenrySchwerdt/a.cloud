use acloud_core::chat::StoredEvent;
use serde_json::Value;

use crate::error::{ApiError, ApiResult};
use crate::signer::Draft;

const DEFAULT_STATE_LEVEL: i64 = 50;
const THRESHOLDS: [(&str, i64); 7] = [
    ("ban", 50),
    ("kick", 50),
    ("redact", 50),
    ("invite", 0),
    ("state_default", 50),
    ("events_default", 0),
    ("users_default", 0),
];

pub struct Levels {
    power: Value,
    creators: Vec<String>,
}

pub struct Standing<'a> {
    pub sender: Option<&'a str>,
    pub target: Option<&'a str>,
}

pub fn creators(create: &StoredEvent) -> Vec<String> {
    let mut found = vec![create.sender.clone()];
    if let Some(extra) = create
        .content
        .get("additional_creators")
        .and_then(Value::as_array)
    {
        found.extend(extra.iter().filter_map(Value::as_str).map(str::to_owned));
    }
    found
}

fn int(value: Option<&Value>) -> Option<i64> {
    value.and_then(Value::as_i64)
}

impl Levels {
    pub fn new(power: Option<&StoredEvent>, create: &StoredEvent) -> Self {
        Self {
            power: power.map_or(Value::Null, |event| event.content.clone()),
            creators: creators(create),
        }
    }

    pub fn is_creator(&self, user: &str) -> bool {
        self.creators.iter().any(|creator| creator == user)
    }

    pub fn user(&self, user: &str) -> i64 {
        if self.is_creator(user) {
            return i64::MAX;
        }
        int(self.power.get("users").and_then(|users| users.get(user)))
            .or_else(|| int(self.power.get("users_default")))
            .unwrap_or(0)
    }

    pub fn threshold(&self, key: &str) -> i64 {
        let default = THRESHOLDS
            .iter()
            .find_map(|(name, level)| (*name == key).then_some(*level))
            .unwrap_or(DEFAULT_STATE_LEVEL);
        int(self.power.get(key)).unwrap_or(default)
    }

    pub fn event(&self, event_type: &str, is_state: bool) -> i64 {
        int(self
            .power
            .get("events")
            .and_then(|events| events.get(event_type)))
        .unwrap_or_else(|| {
            self.threshold(if is_state {
                "state_default"
            } else {
                "events_default"
            })
        })
    }
}

fn deny(message: &str) -> ApiError {
    ApiError::forbidden(message)
}

fn membership_of(content: &Value) -> Option<&str> {
    content.get("membership").and_then(Value::as_str)
}

fn check_member(
    levels: &Levels,
    join_rule: &str,
    draft: &Draft,
    standing: &Standing<'_>,
    only_create: bool,
) -> ApiResult<()> {
    let target = draft.state_key.as_deref().unwrap_or_default();
    let sender_pl = levels.user(&draft.sender);
    let target_pl = levels.user(target);
    let sender_joined = standing.sender == Some("join");
    match membership_of(&draft.content) {
        Some("join") => {
            if draft.sender != target || standing.target == Some("ban") {
                return Err(deny("You cannot join this room"));
            }
            let first = only_create && levels.is_creator(target);
            let allowed = matches!(standing.target, Some("join" | "invite"))
                || join_rule == "public"
                || first;
            allowed
                .then_some(())
                .ok_or_else(|| deny("You are not invited to this room"))
        }
        Some("invite") => {
            let allowed = sender_joined
                && !matches!(standing.target, Some("join" | "ban"))
                && sender_pl >= levels.threshold("invite");
            allowed
                .then_some(())
                .ok_or_else(|| deny("You cannot invite this user"))
        }
        Some("leave") if draft.sender == target => {
            matches!(standing.target, Some("join" | "invite" | "knock"))
                .then_some(())
                .ok_or_else(|| deny("You are not in this room"))
        }
        Some("leave") => {
            let banned = standing.target == Some("ban");
            let allowed = sender_joined
                && if banned {
                    sender_pl >= levels.threshold("ban")
                } else {
                    sender_pl >= levels.threshold("kick") && sender_pl > target_pl
                };
            allowed
                .then_some(())
                .ok_or_else(|| deny("You cannot remove this user"))
        }
        Some("ban") => {
            let allowed =
                sender_joined && sender_pl >= levels.threshold("ban") && sender_pl > target_pl;
            allowed
                .then_some(())
                .ok_or_else(|| deny("You cannot ban this user"))
        }
        _ => Err(deny("This membership is not supported")),
    }
}

pub fn check_power_levels(levels: &Levels, draft: &Draft) -> ApiResult<()> {
    let new = &draft.content;
    let sender_pl = levels.user(&draft.sender);
    let bad = || ApiError::invalid_param("Power levels must be integers");
    let check_level = |value: Option<&Value>| -> ApiResult<()> {
        match value {
            None => Ok(()),
            Some(found) => found.as_i64().map(|_| ()).ok_or_else(bad),
        }
    };
    for (key, _) in THRESHOLDS {
        check_level(new.get(key))?;
    }
    for section in ["users", "events"] {
        if let Some(map) = new.get(section).and_then(Value::as_object) {
            for value in map.values() {
                check_level(Some(value))?;
            }
        }
    }
    if let Some(users) = new.get("users").and_then(Value::as_object)
        && users.keys().any(|user| levels.is_creator(user))
    {
        return Err(ApiError::invalid_param(
            "Room creators must not appear in power levels",
        ));
    }
    let old = &levels.power;
    let guarded = |before: Option<i64>, after: Option<i64>| {
        before == after || (before.unwrap_or(0) <= sender_pl && after.unwrap_or(0) <= sender_pl)
    };
    for (key, _) in THRESHOLDS {
        if !guarded(int(old.get(key)), int(new.get(key))) {
            return Err(deny("You cannot raise a level above your own"));
        }
    }
    for section in ["users", "events"] {
        let before = old.get(section).and_then(Value::as_object);
        let after = new.get(section).and_then(Value::as_object);
        let names = before
            .into_iter()
            .chain(after)
            .flat_map(|map| map.keys().cloned())
            .collect::<std::collections::BTreeSet<_>>();
        for name in names {
            let was = int(before.and_then(|map| map.get(&name)));
            let now = int(after.and_then(|map| map.get(&name)));
            let own_entry = section == "users" && name == draft.sender;
            let outranks = section != "users" || own_entry || was.unwrap_or(0) < sender_pl;
            if !guarded(was, now) || (was != now && !outranks) {
                return Err(deny(
                    "You cannot change the level of someone at or above your own",
                ));
            }
        }
    }
    Ok(())
}

pub fn check_event(
    levels: &Levels,
    join_rule: &str,
    draft: &Draft,
    standing: &Standing<'_>,
    only_create: bool,
) -> ApiResult<()> {
    if draft.event_type == "m.room.create" {
        return Err(deny("A room has exactly one create event"));
    }
    if draft.event_type == "m.room.member" {
        return check_member(levels, join_rule, draft, standing, only_create);
    }
    if standing.sender != Some("join") {
        return Err(deny("You are not in this room"));
    }
    let is_state = draft.state_key.is_some();
    if let Some(key) = &draft.state_key
        && key.starts_with('@')
        && *key != draft.sender
    {
        return Err(deny("You cannot change the state of another user"));
    }
    if levels.user(&draft.sender) < levels.event(&draft.event_type, is_state) {
        return Err(deny("Your power level is too low for this event"));
    }
    if draft.event_type == "m.room.power_levels" {
        check_power_levels(levels, draft)?;
    }
    Ok(())
}
