use acloud_core::Cloud;
use acloud_office::{OfficeKind, document_pdf, plain_document};
use axum::response::Response;
use laravel::prelude::*;

use crate::http::Result;
use crate::services::Office;
use crate::support::Account;
use crate::support::office as shared;
use crate::support::wiki_files as files;

const DOCX: &str = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

pub async fn docx(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    office: Inject<Office>,
) -> Result<Response> {
    let user = account.user.id;
    let page = cloud.wiki.page(user, id).await?;
    let json = serde_json::to_vec(&plain_document(&page.doc, &page.title))
        .map_err(laravel::Error::from)?;
    let blank = office
        .blank_bytes(user, OfficeKind::Document)
        .await
        .map_err(|error| shared::failure(&error))?;
    let source = std::env::temp_dir().join(format!("acloud-wiki-{}", laravel::str::random(12)));
    tokio::fs::write(&source, blank)
        .await
        .map_err(laravel::Error::from)?;
    let produced = office
        .save(user, OfficeKind::Document, &source, &json)
        .await;
    let _ = tokio::fs::remove_file(&source).await;
    let bytes = produced.map_err(|error| shared::failure(&error))?;

    files::download(&files::file_name(&page.title, "docx"), DOCX, bytes.file)
}

pub async fn pdf(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Response> {
    let page = cloud.wiki.page(account.user.id, id).await?;
    let title = page.title.clone();
    let bytes = tokio::task::spawn_blocking(move || document_pdf(&page.doc, &page.title))
        .await
        .map_err(laravel::Error::from)?;

    files::download(&files::file_name(&title, "pdf"), "application/pdf", bytes)
}
