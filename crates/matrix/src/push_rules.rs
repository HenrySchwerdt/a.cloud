use axum::Json;
use axum::extract::{Path, Query, State};
use ruma::push::Ruleset;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::push::PUSH_RULES;
use crate::state::Matrix;

const KINDS: [&str; 5] = ["override", "underride", "sender", "room", "content"];

#[derive(Deserialize)]
pub struct Placement {
    before: Option<String>,
    after: Option<String>,
}

#[derive(Deserialize)]
pub struct Enabled {
    enabled: bool,
}

#[derive(Deserialize)]
pub struct Actions {
    actions: Value,
}

fn check_kind(kind: &str) -> ApiResult<()> {
    KINDS
        .contains(&kind)
        .then_some(())
        .ok_or_else(|| ApiError::invalid_param("Unknown push rule kind"))
}

fn scope(scope: &str) -> ApiResult<()> {
    (scope == "global")
        .then_some(())
        .ok_or_else(|| ApiError::invalid_param("Only the global scope exists"))
}

async fn load(matrix: &Matrix, session: &Session) -> ApiResult<Value> {
    let ruleset = matrix.ruleset_for(session.user_id, &session.mxid).await?;
    serde_json::to_value(ruleset).map_err(|error| ApiError::unknown(error.to_string()))
}

async fn store(matrix: &Matrix, session: &Session, ruleset: &Value) -> ApiResult<()> {
    serde_json::from_value::<Ruleset>(ruleset.clone())
        .map_err(|error| ApiError::bad_json(format!("Not a valid push rule: {error}")))?;
    matrix
        .cloud
        .chat
        .set_account_data(
            session.user_id,
            None,
            PUSH_RULES,
            &json!({ "global": ruleset }),
        )
        .await?;
    Ok(())
}

fn rules<'a>(ruleset: &'a mut Value, kind: &str) -> ApiResult<&'a mut Vec<Value>> {
    ruleset
        .as_object_mut()
        .map(|object| object.entry(kind).or_insert_with(|| json!([])))
        .and_then(Value::as_array_mut)
        .ok_or_else(|| ApiError::unknown("The stored push rules are damaged"))
}

fn position(list: &[Value], id: &str) -> Option<usize> {
    list.iter().position(|rule| rule["rule_id"] == id)
}

pub async fn all(State(matrix): State<Matrix>, session: Session) -> ApiResult {
    let ruleset = load(&matrix, &session).await?;
    store(&matrix, &session, &ruleset).await?;
    Ok(Json(json!({ "global": ruleset })))
}

pub async fn global(
    State(matrix): State<Matrix>,
    session: Session,
    Path(name): Path<String>,
) -> ApiResult {
    scope(&name)?;
    Ok(Json(load(&matrix, &session).await?))
}

pub async fn show(
    State(matrix): State<Matrix>,
    session: Session,
    Path((name, kind, id)): Path<(String, String, String)>,
) -> ApiResult {
    scope(&name)?;
    check_kind(&kind)?;
    let mut ruleset = load(&matrix, &session).await?;
    let list = rules(&mut ruleset, &kind)?;
    position(list, &id)
        .map(|index| Json(list[index].clone()))
        .ok_or_else(|| ApiError::not_found("Push rule not found"))
}

pub async fn put(
    State(matrix): State<Matrix>,
    session: Session,
    Path((name, kind, id)): Path<(String, String, String)>,
    Query(placement): Query<Placement>,
    JsonBody(body): JsonBody<Value>,
) -> ApiResult {
    scope(&name)?;
    check_kind(&kind)?;
    if id.starts_with('.') || id.is_empty() {
        return Err(ApiError::invalid_param(
            "Rule ids starting with a dot belong to the server",
        ));
    }
    let actions = body
        .get("actions")
        .filter(|found| found.is_array())
        .ok_or_else(|| ApiError::missing_param("actions are required"))?;
    let mut rule = json!({ "rule_id": id, "default": false, "enabled": true, "actions": actions });
    for field in ["conditions", "pattern"] {
        if let (Some(value), Some(object)) = (body.get(field), rule.as_object_mut()) {
            object.insert(field.to_owned(), value.clone());
        }
    }
    let mut ruleset = load(&matrix, &session).await?;
    let list = rules(&mut ruleset, &kind)?;
    if let Some(index) = position(list, &id) {
        list.remove(index);
    }
    let index = placement
        .before
        .as_deref()
        .and_then(|other| position(list, other))
        .or_else(|| {
            placement
                .after
                .as_deref()
                .and_then(|other| position(list, other))
                .map(|index| index + 1)
        })
        .unwrap_or(0);
    list.insert(index, rule);
    store(&matrix, &session, &ruleset).await?;
    Ok(Json(json!({})))
}

pub async fn remove(
    State(matrix): State<Matrix>,
    session: Session,
    Path((name, kind, id)): Path<(String, String, String)>,
) -> ApiResult {
    scope(&name)?;
    check_kind(&kind)?;
    let mut ruleset = load(&matrix, &session).await?;
    let list = rules(&mut ruleset, &kind)?;
    let index = position(list, &id).ok_or_else(|| ApiError::not_found("Push rule not found"))?;
    if list[index]["default"] == true {
        return Err(ApiError::invalid_param("Default rules cannot be deleted"));
    }
    list.remove(index);
    store(&matrix, &session, &ruleset).await?;
    Ok(Json(json!({})))
}

async fn edit(
    matrix: &Matrix,
    session: &Session,
    kind: &str,
    id: &str,
    field: &str,
    value: Value,
) -> ApiResult {
    check_kind(kind)?;
    let mut ruleset = load(matrix, session).await?;
    let list = rules(&mut ruleset, kind)?;
    let index = position(list, id).ok_or_else(|| ApiError::not_found("Push rule not found"))?;
    list[index][field] = value;
    store(matrix, session, &ruleset).await?;
    Ok(Json(json!({})))
}

pub async fn set_enabled(
    State(matrix): State<Matrix>,
    session: Session,
    Path((name, kind, id)): Path<(String, String, String)>,
    JsonBody(body): JsonBody<Enabled>,
) -> ApiResult {
    scope(&name)?;
    edit(
        &matrix,
        &session,
        &kind,
        &id,
        "enabled",
        json!(body.enabled),
    )
    .await
}

pub async fn set_actions(
    State(matrix): State<Matrix>,
    session: Session,
    Path((name, kind, id)): Path<(String, String, String)>,
    JsonBody(body): JsonBody<Actions>,
) -> ApiResult {
    scope(&name)?;
    edit(&matrix, &session, &kind, &id, "actions", body.actions).await
}

async fn field(matrix: &Matrix, session: &Session, kind: &str, id: &str, name: &str) -> ApiResult {
    check_kind(kind)?;
    let mut ruleset = load(matrix, session).await?;
    let list = rules(&mut ruleset, kind)?;
    let index = position(list, id).ok_or_else(|| ApiError::not_found("Push rule not found"))?;
    Ok(Json(json!({ name: list[index][name] })))
}

pub async fn get_enabled(
    State(matrix): State<Matrix>,
    session: Session,
    Path((name, kind, id)): Path<(String, String, String)>,
) -> ApiResult {
    scope(&name)?;
    field(&matrix, &session, &kind, &id, "enabled").await
}

pub async fn get_actions(
    State(matrix): State<Matrix>,
    session: Session,
    Path((name, kind, id)): Path<(String, String, String)>,
) -> ApiResult {
    scope(&name)?;
    field(&matrix, &session, &kind, &id, "actions").await
}
