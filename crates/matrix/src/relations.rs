use acloud_core::chat::RelationQuery;
use axum::Json;
use axum::extract::{Path, Query, State};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::Session;
use crate::render;
use crate::send::{position, require_seen, token};
use crate::state::Matrix;

const DEFAULT_RELATIONS: i64 = 30;
const DEFAULT_THREADS: i64 = 10;

#[derive(Deserialize)]
pub struct Page {
    from: Option<String>,
    to: Option<String>,
    dir: Option<String>,
    limit: Option<i64>,
    recurse: Option<bool>,
}

#[derive(Deserialize)]
pub struct ThreadPage {
    from: Option<String>,
    limit: Option<i64>,
    include: Option<String>,
}

async fn page(
    matrix: &Matrix,
    session: &Session,
    room_id: String,
    target: String,
    rel_type: Option<String>,
    event_type: Option<String>,
    page: Page,
) -> ApiResult {
    require_seen(matrix, session, &room_id).await?;
    let chat = &matrix.cloud.chat;
    chat.event(&room_id, session.user_id, &target)
        .await
        .map_err(|_| ApiError::not_found("Event not found."))?;
    let backward = page.dir.as_deref() != Some("f");
    let recurse = page.recurse.unwrap_or(false);
    let from = page.from.as_deref().map(position).transpose()?;
    let found = chat
        .relations(&RelationQuery {
            room_id,
            user_id: session.user_id,
            target,
            rel_type,
            event_type,
            backward,
            from,
            to: page.to.as_deref().map(position).transpose()?,
            limit: page.limit.unwrap_or(DEFAULT_RELATIONS),
            recurse,
        })
        .await?;
    let mut body = json!({ "chunk": render::events(&found.events) });
    if let Some(object) = body.as_object_mut() {
        if let Some(last) = found.events.last().filter(|_| found.has_more) {
            object.insert("next_batch".to_owned(), json!(token(last.stream_pos)));
        }
        if let Some(first) = found.events.first() {
            object.insert("prev_batch".to_owned(), json!(token(first.stream_pos)));
        }
        if recurse {
            object.insert("recursion_depth".to_owned(), json!(3));
        }
    }
    Ok(Json(body))
}

pub async fn all(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room, event)): Path<(String, String)>,
    Query(query): Query<Page>,
) -> ApiResult {
    page(&matrix, &session, room, event, None, None, query).await
}

pub async fn by_type(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room, event, rel_type)): Path<(String, String, String)>,
    Query(query): Query<Page>,
) -> ApiResult {
    page(&matrix, &session, room, event, Some(rel_type), None, query).await
}

pub async fn by_type_and_kind(
    State(matrix): State<Matrix>,
    session: Session,
    Path((room, event, rel_type, kind)): Path<(String, String, String, String)>,
    Query(query): Query<Page>,
) -> ApiResult {
    page(
        &matrix,
        &session,
        room,
        event,
        Some(rel_type),
        Some(kind),
        query,
    )
    .await
}

pub async fn threads(
    State(matrix): State<Matrix>,
    session: Session,
    Path(room_id): Path<String>,
    Query(query): Query<ThreadPage>,
) -> ApiResult {
    require_seen(&matrix, &session, &room_id).await?;
    let before = query.from.as_deref().map(position).transpose()?;
    let (roots, more) = matrix
        .cloud
        .chat
        .threads(
            &room_id,
            session.user_id,
            &session.mxid,
            query.include.as_deref() == Some("participated"),
            before,
            query.limit.unwrap_or(DEFAULT_THREADS),
        )
        .await?;
    let chunk: Vec<Value> = roots
        .iter()
        .map(|thread| {
            let mut root = render::client_event(&thread.root);
            root["unsigned"]["m.relations"] = json!({
                "m.thread": {
                    "latest_event": render::client_event(&thread.latest),
                    "count": thread.count,
                    "current_user_participated": thread.participated,
                },
            });
            root
        })
        .collect();
    let mut body = json!({ "chunk": chunk });
    if let (Some(last), Some(object)) = (roots.last().filter(|_| more), body.as_object_mut()) {
        object.insert("next_batch".to_owned(), json!(token(last.activity_pos)));
    }
    Ok(Json(body))
}
