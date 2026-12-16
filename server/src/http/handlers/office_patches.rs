use acloud_api::SavedOffice;
use acloud_core::{Cloud, Error};
use acloud_dav::ClientAddress;
use acloud_office::{OfficeKind, OfficeModel, SpreadsheetPatch, apply_patch};
use axum::Extension;
use axum::body::Bytes;
use axum::http::HeaderMap;
use laravel::prelude::*;
use serde::Deserialize;

use super::file_content::client_of;
use crate::http::Result;
use crate::services::Office;
use crate::services::office::Remembered;
use crate::support::Account;
use crate::support::office as shared;
use crate::support::office_body::{parse, require_revision};
use crate::support::office_save::{Saving, commit, conflict, require_editable};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Patch {
    revision: String,
    is_checkpoint: bool,
    patch: SpreadsheetPatch,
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
    let request: Patch = parse(&headers, &body)?;
    require_revision(&request.revision)?;
    let entry = cloud.files.find(account.user.id, id).await?;
    if shared::kind_of(&entry) != Some(OfficeKind::Spreadsheet) {
        return Err(laravel::abort(404).into());
    }
    if entry.node.etag != request.revision {
        return Err(conflict().into());
    }
    let saving = Saving {
        cloud: &cloud,
        office: &office,
        user_id: account.user.id,
        client: client_of(address),
    };
    require_editable(&saving, &entry, OfficeKind::Spreadsheet).await?;
    let mut book = base_model(&saving, &entry).await?;
    apply_patch(&mut book, &request.patch).map_err(|error| shared::failure(&error))?;
    let model = OfficeModel::Spreadsheet(book);
    let saved = commit(
        &saving,
        &entry,
        OfficeKind::Spreadsheet,
        &request.revision,
        request.is_checkpoint,
        &model,
    )
    .await?;

    Ok(Json(saved))
}

async fn base_model(
    saving: &Saving<'_>,
    entry: &acloud_core::files::Entry,
) -> Result<acloud_office::SpreadsheetModel> {
    let kind = OfficeKind::Spreadsheet;
    let key = if entry.node.size == 0 {
        saving
            .office
            .blank_model(saving.user_id, kind)
            .await
            .map_err(|error| shared::failure(&error))?
    } else {
        let blob = entry.node.blob.clone().ok_or(Error::NotFound)?;
        let path = saving.cloud.files.blobs().path(&blob)?;
        match saving
            .office
            .opened(saving.user_id, &path, &blob, kind)
            .await
            .map_err(|error| shared::failure(&error))?
        {
            Remembered::Ok(_) => blob,
            Remembered::Failed { .. } => {
                return Err(laravel::abort_with(403, "read_only").into());
            }
        }
    };
    let json = saving
        .office
        .model_json(&key)
        .await
        .ok_or_else(|| laravel::abort(404))?;
    match serde_json::from_slice::<OfficeModel>(&json) {
        Ok(OfficeModel::Spreadsheet(book)) => Ok(book),
        _ => Err(crate::http::Failure::invalid("model", "invalid_model")),
    }
}
