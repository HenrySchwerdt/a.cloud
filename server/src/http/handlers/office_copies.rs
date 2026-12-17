use acloud_api::FileEntry;
use acloud_core::files::Target;
use acloud_core::{Cloud, Error};
use acloud_dav::ClientAddress;
use acloud_office::OfficeModel;
use axum::Extension;
use axum::body::Bytes;
use axum::http::HeaderMap;
use laravel::prelude::*;
use serde::Deserialize;

use super::file_content::client_of;
use crate::http::{Failure, Result};
use crate::services::Office;
use crate::support::office as shared;
use crate::support::office_body::parse;
use crate::support::office_new::{create_file, with_extension};
use crate::support::office_save::{Saving, original_source};
use crate::support::{Account, views};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Copy {
    parent_id: i64,
    name: String,
    model: Option<OfficeModel>,
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    office: Inject<Office>,
    address: Option<Extension<ClientAddress>>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<(StatusCode, Json<FileEntry>)> {
    let request: Copy = parse(&headers, &body)?;
    let user_id = account.user.id;
    let entry = cloud.files.find(user_id, id).await?;
    let kind = shared::kind_of(&entry).ok_or(Error::NotFound)?;
    let name = with_extension(&request.name, kind);
    let created = match request.model {
        None => {
            let target = Target {
                parent_id: request.parent_id,
                name,
                is_overwrite: false,
            };
            cloud
                .files
                .copy(user_id, id, target)
                .await
                .map_err(|error| Failure::on_field(error, "name"))?
                .entry
        }
        Some(model) => {
            shared::refuse_document_model(kind)?;
            let client = client_of(address);
            let _transfer = cloud.transfers.acquire(Some(user_id), &client)?;
            let saving = Saving {
                cloud: &cloud,
                office: &office,
                user_id,
                client,
            };
            let source = original_source(&saving, &entry, kind).await?;
            let json = serde_json::to_vec(&model).map_err(laravel::Error::from)?;
            let produced = office.save(user_id, kind, &source, &json).await;
            if entry.node.size == 0 {
                let _ = tokio::fs::remove_file(&source).await;
            }
            let saved = produced.map_err(|error| shared::failure(&error))?;
            create_file(&cloud, user_id, request.parent_id, &name, saved.file).await?
        }
    };

    Ok((StatusCode::CREATED, Json(views::file_entry(&created))))
}
