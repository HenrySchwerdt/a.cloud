use std::collections::HashMap;

use axum::Json;
use axum::extract::State;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::error::{ApiError, ApiResult};
use crate::extract::{JsonBody, Session};
use crate::ids;
use crate::state::Matrix;

#[derive(Deserialize)]
pub struct Search {
    search_term: String,
    limit: Option<i64>,
}

impl Matrix {
    pub async fn resolve(&self, mxid: &str) -> ApiResult<(i64, String)> {
        let server = self.server_name().await?;
        let name = ids::local_username(mxid, &server)
            .ok_or_else(|| ApiError::forbidden("Only users of this server can be invited"))?;
        self.cloud
            .chat
            .user_ids_of(std::slice::from_ref(&name))
            .await?
            .into_iter()
            .next()
            .map(|(id, _)| (id, ids::mxid(&name, &server)))
            .ok_or_else(|| ApiError::not_found("Unknown user"))
    }

    pub async fn mxids(&self, user_ids: &[i64]) -> ApiResult<HashMap<i64, String>> {
        let server = self.server_name().await?;
        Ok(self
            .cloud
            .chat
            .usernames(user_ids)
            .await?
            .into_iter()
            .map(|(id, name)| (id, ids::mxid(&ids::localpart_of(&name), &server)))
            .collect())
    }
}

pub async fn search(
    State(matrix): State<Matrix>,
    session: Session,
    JsonBody(body): JsonBody<Search>,
) -> ApiResult {
    let server = matrix.server_name().await?;
    let limit = body.limit.unwrap_or(10);
    let found = matrix
        .cloud
        .chat
        .search_people(session.user_id, body.search_term.trim(), limit + 1)
        .await?;
    let limited = i64::try_from(found.len()).is_ok_and(|count| count > limit);
    let results: Vec<Value> = found
        .into_iter()
        .map(|(_, name, display)| (ids::localpart_of(&name), display))
        .filter(|(localpart, _)| ids::is_valid_localpart(localpart))
        .take(usize::try_from(limit).unwrap_or(10))
        .map(|(localpart, display)| {
            json!({ "user_id": ids::mxid(&localpart, &server), "display_name": display })
        })
        .collect();
    Ok(Json(json!({ "results": results, "limited": limited })))
}
