use acloud_core::{Cloud, Error};
use axum::http::{HeaderMap, HeaderValue, header};
use axum::response::Response;
use laravel::prelude::*;

use crate::http::Result;
use crate::services::Office;
use crate::services::office::{Remembered, gunzip};
use crate::support::Account;
use crate::support::office as shared;

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    office: Inject<Office>,
    headers: HeaderMap,
) -> Result<Response> {
    let entry = cloud.files.find(account.user.id, id).await?;
    let kind = shared::kind_of(&entry).ok_or(Error::NotFound)?;
    let tag = format!("\"{}\"", entry.node.etag);
    let base = Response::builder()
        .header(header::ETAG, &tag)
        .header(header::CACHE_CONTROL, "private, no-cache")
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff");
    if headers
        .get(header::IF_NONE_MATCH)
        .and_then(|value| value.to_str().ok())
        == Some(tag.as_str())
    {
        return Ok(base
            .status(StatusCode::NOT_MODIFIED)
            .body(axum::body::Body::empty())
            .map_err(into_failure)?);
    }
    let key = if entry.node.size == 0 {
        office
            .blank_model(account.user.id, kind)
            .await
            .map_err(|error| shared::failure(&error))?
    } else {
        let blob = entry.node.blob.clone().ok_or(Error::NotFound)?;
        let path = cloud.files.blobs().path(&blob)?;
        match office
            .opened(account.user.id, &path, &blob, kind)
            .await
            .map_err(|error| shared::failure(&error))?
        {
            Remembered::Ok(_) => blob,
            Remembered::Failed { .. } => {
                return Err(laravel::abort_with(422, "unreadable_file").into());
            }
        }
    };
    let zipped = office
        .model_gz(&key)
        .await
        .ok_or_else(|| laravel::abort(404))?;
    let wants_gzip = accepts_gzip(&headers);
    let base = base.header(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    let response = if wants_gzip {
        base.header(header::CONTENT_ENCODING, "gzip")
            .header(header::VARY, "accept-encoding")
            .body(axum::body::Body::from(zipped))
    } else {
        let plain = gunzip(&zipped).map_err(|error| shared::failure(&error))?;
        base.header(header::VARY, "accept-encoding")
            .body(axum::body::Body::from(plain))
    };

    Ok(response.map_err(into_failure)?)
}

fn accepts_gzip(headers: &HeaderMap) -> bool {
    headers
        .get(header::ACCEPT_ENCODING)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.split(',').any(|part| part.trim().starts_with("gzip")))
}

fn into_failure(error: axum::http::Error) -> laravel::Error {
    laravel::Error::msg(error.to_string())
}
