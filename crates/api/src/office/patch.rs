use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::{Cell, CellStyle, ColInfo, DefinedName, Frozen, Merge, RowInfo, Sheet};

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SpreadsheetPatch {
    pub styles: Vec<CellStyle>,
    pub defined_names: Option<Vec<DefinedName>>,
    pub active_sheet: Option<String>,
    pub sheet_order: Option<Vec<String>>,
    pub added_sheets: Vec<Sheet>,
    pub removed_sheets: Vec<String>,
    pub sheets: Vec<SheetPatch>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SheetPatch {
    pub id: String,
    pub name: Option<String>,
    pub state: Option<String>,
    pub row_ids: Option<Vec<String>>,
    pub col_ids: Option<Vec<String>>,
    pub cells: BTreeMap<String, Option<Cell>>,
    pub rows: BTreeMap<String, Option<RowInfo>>,
    pub cols: BTreeMap<String, Option<ColInfo>>,
    pub merges: Option<Vec<Merge>>,
    pub frozen: Option<Frozen>,
}
