use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::account::Person;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    #[ts(type = "number")]
    pub id: i64,
    pub name: String,
    pub is_dir: bool,
    #[ts(type = "number")]
    pub size: i64,
    pub mime: String,
    pub etag: String,
    #[ts(type = "number")]
    pub modified_at: i64,
    #[ts(type = "number")]
    pub created_at: i64,
    #[ts(type = "number | null")]
    pub trashed_at: Option<i64>,
    pub owner: Person,
    pub modified_by: Option<Person>,
    pub can_edit: bool,
    pub can_delete: bool,
    pub can_share: bool,
    pub is_mount: bool,
    pub is_starred: bool,
    pub is_shared: bool,
    pub has_thumbnail: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct Crumb {
    #[ts(type = "number")]
    pub id: i64,
    pub name: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct FolderView {
    pub folder: FileEntry,
    pub crumbs: Vec<Crumb>,
    pub entries: Vec<FileEntry>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct FileList {
    pub entries: Vec<FileEntry>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct CreateFolderRequest {
    #[ts(type = "number")]
    pub parent_id: i64,
    pub name: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct RelocateRequest {
    #[ts(type = "number")]
    pub parent_id: i64,
    pub name: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct StarRequest {
    pub is_starred: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct FileVersion {
    #[ts(type = "number")]
    pub id: i64,
    #[ts(type = "number")]
    pub size: i64,
    #[ts(type = "number")]
    pub modified_at: i64,
}
