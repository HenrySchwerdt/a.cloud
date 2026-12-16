use acloud_core::chat::{BackupKey, BackupVersion};
use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use serde::Deserialize;
use serde_json::{Map, Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct NewVersion {
    algorithm: String,
    auth_data: Value,
}

#[derive(Deserialize)]
pub struct VersionQuery {
    version: Option<String>,
}

#[derive(Deserialize)]
pub struct Sessions {
    #[serde(default)]
    rooms: Map<String, Value>,
}

fn render(version: &BackupVersion) -> Value {
    json!({
        "algorithm": version.algorithm,
        "auth_data": version.auth_data,
        "count": version.count,
        "etag": version.etag.to_string(),
        "version": version.version.to_string(),
    })
}

fn version_number(text: &str) -> ApiResult<i64> {
    text.parse()
        .map_err(|_| ApiError::not_found("Unknown backup version"))
}

pub async fn create(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<NewVersion>,
) -> ApiResult {
    let version = matrix
        .cloud
        .chat
        .create_backup_version(session.user_id, &body.algorithm, &body.auth_data)
        .await?;
    Ok(Json(json!({ "version": version.to_string() })))
}

pub async fn latest(State(matrix): State<Matrix>, session: Session) -> ApiResult {
    let version = matrix
        .cloud
        .chat
        .backup_version(session.user_id, None)
        .await
        .map_err(|error| match error {
            acloud_core::Error::NotFound => ApiError::not_found("No current backup version"),
            other => other.into(),
        })?;
    Ok(Json(render(&version)))
}

pub async fn show(
    State(matrix): State<Matrix>,
    session: Session,
    Path(version): Path<String>,
) -> ApiResult {
    let found = matrix
        .cloud
        .chat
        .backup_version(session.user_id, Some(version_number(&version)?))
        .await?;
    Ok(Json(render(&found)))
}

pub async fn update(
    State(matrix): State<Matrix>,
    session: Session,
    Path(version): Path<String>,
    JsonBody(body): JsonBody<NewVersion>,
) -> ApiResult {
    matrix
        .cloud
        .chat
        .update_backup_auth_data(session.user_id, version_number(&version)?, &body.auth_data)
        .await?;
    Ok(Json(json!({})))
}

pub async fn remove(
    State(matrix): State<Matrix>,
    session: Session,
    Path(version): Path<String>,
) -> ApiResult {
    matrix
        .cloud
        .chat
        .delete_backup_version(session.user_id, version_number(&version)?)
        .await?;
    Ok(Json(json!({})))
}

async fn current(matrix: &Matrix, session: &Session, asked: Option<&str>) -> ApiResult<i64> {
    let asked =
        version_number(asked.ok_or_else(|| ApiError::missing_param("version is required"))?)?;
    let latest = matrix
        .cloud
        .chat
        .backup_version(session.user_id, None)
        .await?;
    if latest.version != asked {
        return Err(ApiError::new(
            StatusCode::FORBIDDEN,
            "M_WRONG_ROOM_KEYS_VERSION",
            "Wrong backup version",
        )
        .with(json!({ "current_version": latest.version.to_string() })));
    }
    Ok(asked)
}

fn parse_session(room: &str, id: &str, value: &Value) -> ApiResult<BackupKey> {
    let number = |name: &str| value.get(name).and_then(Value::as_i64).unwrap_or(0);
    Ok(BackupKey {
        room_id: room.to_owned(),
        session_id: id.to_owned(),
        first_message_index: number("first_message_index"),
        forwarded_count: number("forwarded_count"),
        is_verified: value
            .get("is_verified")
            .and_then(Value::as_bool)
            .unwrap_or(false),
        session_data: value
            .get("session_data")
            .cloned()
            .ok_or_else(|| ApiError::bad_json("session_data is missing"))?,
    })
}

fn render_session(key: &BackupKey) -> Value {
    json!({
        "first_message_index": key.first_message_index,
        "forwarded_count": key.forwarded_count,
        "is_verified": key.is_verified,
        "session_data": key.session_data,
    })
}

async fn store(
    matrix: &Matrix,
    session: &Session,
    query: &VersionQuery,
    keys: Vec<BackupKey>,
) -> ApiResult {
    let version = current(matrix, session, query.version.as_deref()).await?;
    let status = matrix
        .cloud
        .chat
        .put_backup_keys(session.user_id, version, &keys)
        .await?;
    Ok(Json(
        json!({ "etag": status.etag.to_string(), "count": status.count }),
    ))
}

pub async fn put_all(
    State(matrix): State<Matrix>,
    session: Session,
    Query(query): Query<VersionQuery>,
    JsonBody(body): JsonBody<Sessions>,
) -> ApiResult {
    let mut keys = Vec::new();
    for (room, data) in &body.rooms {
        for (id, value) in data
            .get("sessions")
            .and_then(Value::as_object)
            .into_iter()
            .flatten()
        {
            keys.push(parse_session(room, id, value)?);
        }
    }
    store(&matrix, &session, &query, keys).await
}

pub async fn put_room(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room): Path<String>,
    Query(query): Query<VersionQuery>,
    JsonBody(body): JsonBody<Value>,
) -> ApiResult {
    let mut keys = Vec::new();
    for (id, value) in body
        .get("sessions")
        .and_then(Value::as_object)
        .into_iter()
        .flatten()
    {
        keys.push(parse_session(&room, id, value)?);
    }
    store(&matrix, &session, &query, keys).await
}

pub async fn put_session(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room, id)): Path<(String, String)>,
    Query(query): Query<VersionQuery>,
    JsonBody(body): JsonBody<Value>,
) -> ApiResult {
    let key = parse_session(&room, &id, &body)?;
    store(&matrix, &session, &query, vec![key]).await
}

async fn fetch(
    matrix: &Matrix,
    session: &Session,
    query: &VersionQuery,
    room: Option<&str>,
    id: Option<&str>,
) -> ApiResult<Vec<BackupKey>> {
    let version = current(matrix, session, query.version.as_deref()).await?;
    Ok(matrix
        .cloud
        .chat
        .backup_keys(session.user_id, version, room, id)
        .await?)
}

fn nest(keys: &[BackupKey]) -> Value {
    let mut rooms = Map::new();
    for key in keys {
        let room = rooms
            .entry(key.room_id.clone())
            .or_insert_with(|| json!({ "sessions": {} }));
        room["sessions"][&key.session_id] = render_session(key);
    }
    Value::Object(rooms)
}

pub async fn get_all(
    State(matrix): State<Matrix>,
    session: Session,
    Query(query): Query<VersionQuery>,
) -> ApiResult {
    let keys = fetch(&matrix, &session, &query, None, None).await?;
    Ok(Json(json!({ "rooms": nest(&keys) })))
}

pub async fn get_room(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room): Path<String>,
    Query(query): Query<VersionQuery>,
) -> ApiResult {
    let keys = fetch(&matrix, &session, &query, Some(&room), None).await?;
    Ok(Json(nest(&keys)[&room].clone().take_or_empty()))
}

trait OrEmpty {
    fn take_or_empty(self) -> Value;
}

impl OrEmpty for Value {
    fn take_or_empty(self) -> Value {
        if self.is_null() {
            json!({ "sessions": {} })
        } else {
            self
        }
    }
}

pub async fn get_session(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room, id)): Path<(String, String)>,
    Query(query): Query<VersionQuery>,
) -> ApiResult {
    let keys = fetch(&matrix, &session, &query, Some(&room), Some(&id)).await?;
    keys.first()
        .map(|key| Json(render_session(key)))
        .ok_or_else(|| ApiError::not_found("Key not found"))
}

async fn wipe(
    matrix: &Matrix,
    session: &Session,
    query: &VersionQuery,
    room: Option<&str>,
    id: Option<&str>,
) -> ApiResult {
    let version = current(matrix, session, query.version.as_deref()).await?;
    let status = matrix
        .cloud
        .chat
        .delete_backup_keys(session.user_id, version, room, id)
        .await?;
    Ok(Json(
        json!({ "etag": status.etag.to_string(), "count": status.count }),
    ))
}

pub async fn delete_all(
    State(matrix): State<Matrix>,
    session: Session,
    Query(query): Query<VersionQuery>,
) -> ApiResult {
    wipe(&matrix, &session, &query, None, None).await
}

pub async fn delete_room(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room): Path<String>,
    Query(query): Query<VersionQuery>,
) -> ApiResult {
    wipe(&matrix, &session, &query, Some(&room), None).await
}

pub async fn delete_session(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room, id)): Path<(String, String)>,
    Query(query): Query<VersionQuery>,
) -> ApiResult {
    wipe(&matrix, &session, &query, Some(&room), Some(&id)).await
}
