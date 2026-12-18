use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use ts_rs::TS;

use crate::files::FileEntry;

mod document;
mod patch;
mod sheet;
mod sheet_extras;
mod slides;

pub use document::*;
pub use patch::*;
pub use sheet::*;
pub use sheet_extras::*;
pub use slides::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub enum OfficeKind {
    Document,
    Spreadsheet,
    Presentation,
    Pdf,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub enum OfficePermission {
    View,
    Edit,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "snake_case")]
pub enum ReadOnlyCode {
    Viewer,
    Locked,
    CannotKeep,
    TooLarge,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
pub struct ReadOnlyReason {
    pub code: ReadOnlyCode,
    pub message: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
pub struct KeptContent {
    pub part: String,
    pub feature: String,
    #[ts(type = "number")]
    pub count: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct OfficeLimits {
    #[ts(type = "number")]
    pub max_model_bytes: u64,
    #[ts(type = "number")]
    pub max_cells: u64,
    #[ts(type = "number")]
    pub max_paragraphs: u64,
    #[ts(type = "number")]
    pub max_slides: u64,
    #[ts(type = "number")]
    pub max_image_bytes: u64,
    #[ts(type = "number")]
    pub checkpoint_seconds: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct OfficeSummary {
    #[ts(type = "number")]
    pub model_bytes: u64,
    #[ts(type = "number")]
    pub cells: u64,
    #[ts(type = "number")]
    pub paragraphs: u64,
    #[ts(type = "number")]
    pub slides: u64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct OfficeEditor {
    pub file: FileEntry,
    #[ts(type = "number | null")]
    pub parent_id: Option<i64>,
    pub kind: OfficeKind,
    pub permission: OfficePermission,
    pub revision: String,
    pub blank: bool,
    pub read_only: Option<ReadOnlyReason>,
    pub kept: Vec<KeptContent>,
    pub limits: OfficeLimits,
    pub summary: OfficeSummary,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct CreateOfficeRequest {
    #[ts(type = "number | null")]
    pub parent_id: Option<i64>,
    pub kind: OfficeKind,
    pub name: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SaveOfficeRequest {
    pub revision: String,
    pub is_checkpoint: bool,
    #[ts(type = "OfficeModel")]
    pub model: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct PatchOfficeRequest {
    pub revision: String,
    pub is_checkpoint: bool,
    #[ts(type = "SpreadsheetPatch")]
    pub patch: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SavedOffice {
    pub file: FileEntry,
    pub revision: String,
    pub kept: Vec<KeptContent>,
    #[ts(type = "{ [clientId: string]: string }")]
    pub id_map: BTreeMap<String, String>,
    pub reload: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub adopted: Option<AdoptedBase>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AdoptedBase {
    #[ts(type = "number")]
    pub epoch: i64,
    #[ts(type = "number")]
    pub head: i64,
    #[ts(type = "number")]
    pub base_seq: i64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SaveOfficeCopyRequest {
    #[ts(type = "number")]
    pub parent_id: i64,
    pub name: String,
    #[ts(type = "OfficeModel | null")]
    pub model: Option<Value>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum OfficeModel {
    Document(Box<DocumentModel>),
    Spreadsheet(SpreadsheetModel),
    Presentation(PresentationModel),
}

impl OfficeKind {
    pub const fn extension(self) -> &'static str {
        match self {
            Self::Document => "docx",
            Self::Spreadsheet => "xlsx",
            Self::Presentation => "pptx",
            Self::Pdf => "pdf",
        }
    }

    pub const fn argument(self) -> &'static str {
        match self {
            Self::Document => "document",
            Self::Spreadsheet => "spreadsheet",
            Self::Presentation => "presentation",
            Self::Pdf => "pdf",
        }
    }

    pub fn from_argument(value: &str) -> Option<Self> {
        match value {
            "document" => Some(Self::Document),
            "spreadsheet" => Some(Self::Spreadsheet),
            "presentation" => Some(Self::Presentation),
            "pdf" => Some(Self::Pdf),
            _ => None,
        }
    }

    pub fn of_name(name: &str) -> Option<Self> {
        match name.rsplit('.').next()?.to_ascii_lowercase().as_str() {
            "docx" | "docm" => Some(Self::Document),
            "xlsx" | "xlsm" => Some(Self::Spreadsheet),
            "pptx" | "pptm" => Some(Self::Presentation),
            "pdf" => Some(Self::Pdf),
            _ => None,
        }
    }
}

pub fn export_office_types(config: &ts_rs::Config) -> Result<(), ts_rs::ExportError> {
    JsonValue::export_all(config)?;
    OfficeModel::export_all(config)?;
    ShapeBase::export_all(config)?;
    Point::export_all(config)?;
    SpreadsheetPatch::export_all(config)?;
    OfficeKind::export_all(config)?;
    OfficePermission::export_all(config)?;
    ReadOnlyCode::export_all(config)?;
    ReadOnlyReason::export_all(config)?;
    KeptContent::export_all(config)?;
    OfficeLimits::export_all(config)?;
    OfficeSummary::export_all(config)?;
    OfficeEditor::export_all(config)?;
    CreateOfficeRequest::export_all(config)?;
    SaveOfficeRequest::export_all(config)?;
    PatchOfficeRequest::export_all(config)?;
    SavedOffice::export_all(config)?;
    AdoptedBase::export_all(config)?;
    SaveOfficeCopyRequest::export_all(config)?;
    Ok(())
}
