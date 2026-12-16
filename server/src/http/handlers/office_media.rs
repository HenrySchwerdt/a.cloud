use acloud_core::{Cloud, Error};
use axum::http::{HeaderValue, header};
use axum::response::Response;
use laravel::prelude::*;

use crate::http::Result;
use crate::services::Office;
use crate::support::Account;
use crate::support::office as shared;

#[laravel::query]
pub struct Part {
    pub part: String,
}

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    Query(wanted): Query<Part>,
    cloud: Inject<Cloud>,
    office: Inject<Office>,
) -> Result<Response> {
    let entry = cloud.files.find(account.user.id, id).await?;
    let kind = shared::kind_of(&entry).ok_or(Error::NotFound)?;
    let blob = entry.node.blob.as_deref().ok_or(Error::NotFound)?;
    let mime = shared::raster_mime(&wanted.part).ok_or_else(|| laravel::abort(404))?;
    let source = cloud.files.blobs().path(blob)?;
    let bytes = office
        .part(account.user.id, kind, &source, &wanted.part)
        .await
        .map_err(|_| laravel::abort(404))?;
    let response = Response::builder()
        .header(header::CONTENT_TYPE, HeaderValue::from_static(mime))
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .header(
            header::CONTENT_SECURITY_POLICY,
            "default-src 'none'; img-src 'self'; sandbox",
        )
        .header(header::CONTENT_DISPOSITION, "inline")
        .header(
            header::CACHE_CONTROL,
            "private, max-age=31536000, immutable",
        )
        .header(header::ETAG, format!("\"{blob}\""))
        .body(axum::body::Body::from(bytes))
        .map_err(|error| laravel::Error::msg(error.to_string()))?;

    Ok(response)
}
