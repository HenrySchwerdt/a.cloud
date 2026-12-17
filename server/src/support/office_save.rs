use acloud_api as api;
use acloud_core::files::{Entry, Session};
use acloud_core::iam::catalogue::OFFICE_EDIT;
use acloud_core::iam::{Kind as IamKind, Resource};
use acloud_core::{Cloud, Error};
use acloud_office::{OfficeKind, OfficeModel, align_ids};
use bytes::Bytes;

use crate::http::Result;
use crate::services::Office;
use crate::services::office::Remembered;
use crate::support::office as shared;
use crate::support::views;

pub struct Saving<'a> {
    pub cloud: &'a Cloud,
    pub office: &'a Office,
    pub user_id: i64,
    pub client: String,
}

pub fn conflict() -> laravel::Error {
    laravel::abort_with(409, "revision_conflict")
}

pub async fn require_editable(saving: &Saving<'_>, entry: &Entry, kind: OfficeKind) -> Result<()> {
    saving
        .cloud
        .iam
        .require(
            saving.user_id,
            OFFICE_EDIT,
            Resource {
                kind: IamKind::Node,
                id: entry.node.id,
            },
        )
        .await?;
    let blob = entry.node.blob.as_deref().ok_or(Error::NotFound)?;
    if entry.node.size == 0 {
        return Ok(());
    }
    let path = saving.cloud.files.blobs().path(blob)?;
    match saving
        .office
        .opened(saving.user_id, &path, blob, kind)
        .await
        .map_err(|error| shared::failure(&error))?
    {
        Remembered::Ok(meta)
            if meta.read_only.is_some()
                || shared::is_too_large(&meta)
                || shared::is_macro_mismatch(&meta, &entry.name) =>
        {
            Err(laravel::abort_with(403, "read_only").into())
        }
        Remembered::Ok(_) => Ok(()),
        Remembered::Failed { .. } => Err(laravel::abort_with(403, "read_only").into()),
    }
}

pub async fn original_source(
    saving: &Saving<'_>,
    entry: &Entry,
    kind: OfficeKind,
) -> Result<std::path::PathBuf> {
    if entry.node.size > 0 {
        let blob = entry.node.blob.as_deref().ok_or(Error::NotFound)?;
        return Ok(saving.cloud.files.blobs().path(blob)?);
    }
    let bytes = saving
        .office
        .blank_bytes(saving.user_id, kind)
        .await
        .map_err(|error| shared::failure(&error))?;
    let path = std::env::temp_dir().join(format!("acloud-blank-{}", laravel::str::random(12)));
    tokio::fs::write(&path, bytes)
        .await
        .map_err(laravel::Error::from)?;
    Ok(path)
}

pub async fn commit(
    saving: &Saving<'_>,
    entry: &Entry,
    kind: OfficeKind,
    revision: &str,
    is_checkpoint: bool,
    model: &OfficeModel,
) -> Result<api::SavedOffice> {
    if entry.node.etag != revision {
        return Err(conflict().into());
    }
    require_editable(saving, entry, kind).await?;
    let json = serde_json::to_vec(model).map_err(laravel::Error::from)?;
    let source = original_source(saving, entry, kind).await?;
    let produced = saving
        .office
        .save(saving.user_id, kind, &source, &json)
        .await;
    if entry.node.size == 0 {
        let _ = tokio::fs::remove_file(&source).await;
    }
    let saved = produced.map_err(|error| shared::failure(&error))?;
    let written = store(saving, entry, revision, saved.file, is_checkpoint).await?;
    if let (Some(opened), Some(blob)) = (saved.opened, written.node.blob.as_deref()) {
        let _ = saving.office.remember_open(blob, &opened).await;
    }
    describe(saving, &written, kind, model).await
}

async fn store(
    saving: &Saving<'_>,
    entry: &Entry,
    revision: &str,
    bytes: Vec<u8>,
    is_checkpoint: bool,
) -> Result<Entry> {
    let node_id = entry.node.id;
    let _transfer = saving
        .cloud
        .transfers
        .acquire(Some(saving.user_id), &saving.client)?;
    let limit = saving
        .cloud
        .files
        .upload_limit(saving.user_id, node_id)
        .await?;
    let stream = futures_util::stream::iter([Ok::<_, std::io::Error>(Bytes::from(bytes))]);
    let blob = match saving.cloud.files.blobs().store(stream, limit).await {
        Ok(blob) => blob,
        Err(error) => return Err(saving.cloud.files.name_quota(node_id, error).await.into()),
    };
    let session = Session {
        is_checkpoint,
        window_seconds: shared::RUNNING_WINDOW_SECONDS,
    };
    match saving
        .cloud
        .files
        .save_node(saving.user_id, node_id, blob, revision, session)
        .await
    {
        Err(Error::Changed) => Err(conflict().into()),
        other => Ok(other?.entry),
    }
}

async fn describe(
    saving: &Saving<'_>,
    written: &Entry,
    kind: OfficeKind,
    sent: &OfficeModel,
) -> Result<api::SavedOffice> {
    let blob = written.node.blob.as_deref().ok_or(Error::NotFound)?;
    let path = saving.cloud.files.blobs().path(blob)?;
    let reopened = saving
        .office
        .opened(saving.user_id, &path, blob, kind)
        .await;
    let (kept, id_map, reload) = match reopened {
        Ok(Remembered::Ok(meta)) => {
            let saved = saving
                .office
                .model_json(blob)
                .await
                .and_then(|json| serde_json::from_slice::<OfficeModel>(&json).ok());
            let aligned = saved.and_then(|saved| align_ids(sent, &saved));
            let map = aligned.clone().unwrap_or_default();
            (
                meta.kept.clone(),
                map,
                aligned.is_none() || has_new_lists(sent),
            )
        }
        _ => (Vec::new(), std::collections::BTreeMap::new(), true),
    };

    Ok(api::SavedOffice {
        file: views::file_entry(written),
        revision: written.node.etag.clone(),
        kept,
        id_map,
        reload,
    })
}

fn has_new_lists(model: &OfficeModel) -> bool {
    match model {
        OfficeModel::Document(document) => contains_new_list(&document.doc),
        _ => false,
    }
}

fn contains_new_list(node: &acloud_office::DocNode) -> bool {
    let is_new = node
        .attrs
        .as_ref()
        .and_then(|attrs| attrs.get("list"))
        .is_some_and(|list| list.get("numId").is_some_and(serde_json::Value::is_null));
    is_new || node.content.iter().flatten().any(contains_new_list)
}
