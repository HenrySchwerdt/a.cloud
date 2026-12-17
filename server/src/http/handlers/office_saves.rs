use acloud_api::SavedOffice;
use acloud_core::{Cloud, Error};
use acloud_dav::ClientAddress;
use acloud_office::OfficeModel;
use axum::Extension;
use axum::body::Bytes;
use axum::http::HeaderMap;
use laravel::prelude::*;
use serde::Deserialize;

use super::file_content::client_of;
use crate::http::Result;
use crate::services::Office;
use crate::support::Account;
use crate::support::office as shared;
use crate::support::office_body::{parse, require_revision};
use crate::support::office_save::{Saving, commit};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Save {
    revision: String,
    is_checkpoint: bool,
    model: OfficeModel,
}

pub async fn update(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    office: Inject<Office>,
    address: Option<Extension<ClientAddress>>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Json<SavedOffice>> {
    let entry = cloud.files.find(account.user.id, id).await?;
    let kind = shared::kind_of(&entry).ok_or(Error::NotFound)?;
    shared::refuse_document_model(kind)?;
    let save: Save = parse(&headers, &body)?;
    require_revision(&save.revision)?;
    let saving = Saving {
        cloud: &cloud,
        office: &office,
        user_id: account.user.id,
        client: client_of(address),
    };
    let saved = commit(
        &saving,
        &entry,
        kind,
        &save.revision,
        save.is_checkpoint,
        &save.model,
    )
    .await?;

    Ok(Json(saved))
}
