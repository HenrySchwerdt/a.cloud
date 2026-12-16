use std::collections::{BTreeMap, HashMap};

use acloud_core::chat::Notification;
use ruma::push::{Action, PushConditionPowerLevelsCtx, PushConditionRoomCtx, Ruleset};
use ruma::room_version_rules::RoomPowerLevelsRules;
use ruma::serde::Raw;
use ruma::{OwnedRoomId, OwnedUserId, UInt};
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::signer::rules_of;
use crate::state::Matrix;

pub const PUSH_RULES: &str = "m.push_rules";

pub struct Evaluation<'a> {
    pub room_id: &'a str,
    pub version: &'a str,
    pub sender: &'a str,
    pub event: Value,
    pub power_levels: Option<&'a Value>,
    pub creators: Vec<String>,
    pub members: Vec<(i64, String)>,
    pub thread: String,
}

fn bad<T>(_: T) -> ApiError {
    ApiError::unknown("A push rule input could not be read")
}

fn power_context(evaluation: &Evaluation<'_>) -> ApiResult<Option<PushConditionPowerLevelsCtx>> {
    let Some(levels) = evaluation.power_levels else {
        return Ok(None);
    };
    let rules = rules_of(evaluation.version)?;
    let creators: Vec<OwnedUserId> = evaluation
        .creators
        .iter()
        .filter_map(|creator| OwnedUserId::try_from(creator.as_str()).ok())
        .collect();
    let users: BTreeMap<OwnedUserId, ruma::Int> = levels
        .get("users")
        .and_then(Value::as_object)
        .into_iter()
        .flatten()
        .filter_map(|(user, level)| {
            Some((
                OwnedUserId::try_from(user.as_str()).ok()?,
                ruma::Int::new(level.as_i64()?)?,
            ))
        })
        .collect();
    let default = ruma::Int::new(
        levels
            .get("users_default")
            .and_then(Value::as_i64)
            .unwrap_or(0),
    )
    .unwrap_or_default();
    let notifications = serde_json::from_value(
        levels
            .get("notifications")
            .cloned()
            .unwrap_or_else(|| json!({})),
    )
    .map_err(bad)?;
    Ok(Some(PushConditionPowerLevelsCtx::new(
        users,
        default,
        notifications,
        RoomPowerLevelsRules::new(&rules.authorization, creators),
    )))
}

fn ruleset_of(stored: Option<&Value>, mxid: &str) -> ApiResult<Ruleset> {
    let user = OwnedUserId::try_from(mxid).map_err(bad)?;
    let global = stored
        .and_then(|content| content.get("global"))
        .and_then(|global| serde_json::from_value::<Ruleset>(global.clone()).ok());
    Ok(global.unwrap_or_else(|| Ruleset::server_default(&user)))
}

impl Matrix {
    pub async fn ruleset_for(&self, user_id: i64, mxid: &str) -> ApiResult<Ruleset> {
        let stored = self
            .cloud
            .chat
            .account_data(user_id, None, PUSH_RULES)
            .await?;
        ruleset_of(stored.as_ref(), mxid)
    }

    pub async fn decide(&self, evaluation: &Evaluation<'_>) -> ApiResult<Vec<Notification>> {
        let ids: Vec<i64> = evaluation.members.iter().map(|(id, _)| *id).collect();
        let stored: HashMap<i64, Value> = self
            .cloud
            .chat
            .global_account_data_of(&ids, PUSH_RULES)
            .await?
            .into_iter()
            .collect();
        let names: HashMap<i64, String> = self
            .cloud
            .chat
            .display_names(&ids)
            .await?
            .into_iter()
            .collect();
        let raw: Raw<Value> = Raw::new(&evaluation.event).map_err(bad)?;
        let room_id = OwnedRoomId::try_from(evaluation.room_id).map_err(bad)?;
        let power = power_context(evaluation)?;
        let count = UInt::try_from(evaluation.members.len()).unwrap_or_default();
        let mut found = Vec::new();
        for (user_id, mxid) in &evaluation.members {
            if mxid == evaluation.sender {
                continue;
            }
            let ruleset = ruleset_of(stored.get(user_id), mxid)?;
            let mut context = PushConditionRoomCtx::new(
                room_id.clone(),
                count,
                OwnedUserId::try_from(mxid.as_str()).map_err(bad)?,
                names.get(user_id).cloned().unwrap_or_default(),
            );
            context.power_levels.clone_from(&power);
            let actions = ruleset.get_actions(&raw, &context).await;
            if actions.iter().any(Action::should_notify) {
                found.push(Notification {
                    user_id: *user_id,
                    highlight: actions.iter().any(Action::is_highlight),
                    thread_id: evaluation.thread.clone(),
                });
            }
        }
        Ok(found)
    }
}
