use acloud_core::chat::NewPusher;
use axum::Json;
use axum::extract::{Query, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::render;
use crate::state::Matrix;

const MAX_FIELD: usize = 512;

#[derive(Deserialize)]
pub struct PusherBody {
    app_id: String,
    pushkey: String,
    kind: Option<String>,
    #[serde(default)]
    app_display_name: String,
    #[serde(default)]
    device_display_name: String,
    profile_tag: Option<String>,
    #[serde(default)]
    lang: String,
    #[serde(default)]
    data: Value,
    #[serde(default)]
    append: bool,
}

#[derive(Deserialize)]
pub struct Page {
    from: Option<String>,
    limit: Option<i64>,
    only: Option<String>,
}

fn clip(text: &str) -> String {
    text.chars().take(MAX_FIELD).collect()
}

fn validated(body: PusherBody, device_id: &str, allow_local: bool) -> ApiResult<NewPusher> {
    let kind = body.kind.unwrap_or_default();
    if body.app_id.is_empty() || body.pushkey.is_empty() || body.app_id.len() > MAX_FIELD {
        return Err(ApiError::missing_param("app_id and pushkey are required"));
    }
    if kind == "http" {
        let url = body
            .data
            .get("url")
            .and_then(Value::as_str)
            .unwrap_or_default();
        let secure = url.starts_with("https://") || (allow_local && url.starts_with("http://"));
        if !secure || url.len() > MAX_FIELD {
            return Err(ApiError::invalid_param(
                "An http pusher needs an https url in data",
            ));
        }
        if body.data.get("format").and_then(Value::as_str) != Some("event_id_only") {
            return Err(ApiError::invalid_param(
                "This server only sends push with the event_id_only format",
            ));
        }
    } else if kind != "email" {
        return Err(ApiError::invalid_param("Unsupported pusher kind"));
    }
    Ok(NewPusher {
        app_id: clip(&body.app_id),
        pushkey: clip(&body.pushkey),
        kind,
        app_display_name: clip(&body.app_display_name),
        device_display_name: clip(&body.device_display_name),
        profile_tag: body.profile_tag.as_deref().map(clip),
        lang: clip(&body.lang),
        data: body.data,
        device_id: Some(device_id.to_owned()),
    })
}

pub async fn set(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<PusherBody>,
) -> ApiResult {
    let chat = &matrix.cloud.chat;
    if body.kind.is_none() {
        chat.remove_pusher(session.user_id, &body.app_id, &body.pushkey)
            .await?;
        matrix
            .audit_session(
                &session,
                "chat.pusher.remove",
                "chat_pusher",
                &body.app_id,
                &[],
            )
            .await;
        return Ok(Json(json!({})));
    }
    let _ = body.append;
    let app_id = body.app_id.clone();
    let pusher = validated(body, &session.device_id, matrix.config.push_allow_local)?;
    chat.set_pusher(session.user_id, &pusher).await?;
    matrix
        .audit_session(&session, "chat.pusher.set", "chat_pusher", &app_id, &[])
        .await;
    Ok(Json(json!({})))
}

pub async fn list(State(matrix): State<Matrix>, session: Session) -> ApiResult {
    let pushers = matrix.cloud.chat.pushers(session.user_id).await?;
    let found: Vec<Value> = pushers
        .iter()
        .map(|pusher| {
            let mut entry = json!({
                "app_id": pusher.app_id,
                "pushkey": pusher.pushkey,
                "kind": pusher.kind,
                "app_display_name": pusher.app_display_name,
                "device_display_name": pusher.device_display_name,
                "lang": pusher.lang,
                "data": pusher.data,
            });
            if let (Some(tag), Some(object)) = (&pusher.profile_tag, entry.as_object_mut()) {
                object.insert("profile_tag".to_owned(), json!(tag));
            }
            entry
        })
        .collect();
    Ok(Json(json!({ "pushers": found })))
}

pub async fn notifications(
    State(matrix): State<Matrix>,
    session: Session,
    Query(page): Query<Page>,
) -> ApiResult {
    let before = page
        .from
        .as_deref()
        .map(crate::send::position)
        .transpose()?;
    let limit = page.limit.unwrap_or(50).clamp(1, 100);
    let rows = matrix
        .cloud
        .chat
        .notifications(
            session.user_id,
            before,
            page.only.as_deref() == Some("highlight"),
            limit,
        )
        .await?;
    let mut found = Vec::new();
    for row in &rows {
        let Ok(event) = matrix
            .cloud
            .chat
            .event(&row.room_id, session.user_id, &row.event_id)
            .await
        else {
            continue;
        };
        let mut actions = vec![json!("notify")];
        if row.highlight {
            actions.push(json!({ "set_tweak": "highlight" }));
        }
        found.push(json!({
            "actions": actions,
            "event": render::client_event(&event),
            "read": row.is_read,
            "room_id": row.room_id,
            "ts": row.created_at.saturating_mul(1000),
        }));
    }
    let mut body = json!({ "notifications": found });
    if i64::try_from(rows.len()).is_ok_and(|count| count == limit)
        && let (Some(last), Some(object)) = (rows.last(), body.as_object_mut())
    {
        object.insert(
            "next_token".to_owned(),
            json!(crate::send::token(last.stream_pos)),
        );
    }
    Ok(Json(body))
}
