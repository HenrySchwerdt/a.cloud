use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::{
    AutoFilterPatch, Cell, CellStyle, Chart, ColInfo, ConditionalFormat, DataValidation,
    DefinedName, Frozen, Merge, RowInfo, Sheet,
};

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
    pub tab_color: Option<String>,
    pub row_ids: Option<Vec<String>>,
    pub col_ids: Option<Vec<String>>,
    pub cells: BTreeMap<String, Option<Cell>>,
    pub rows: BTreeMap<String, Option<RowInfo>>,
    pub cols: BTreeMap<String, Option<ColInfo>>,
    pub merges: Option<Vec<Merge>>,
    pub frozen: Option<Frozen>,
    pub auto_filter: Option<AutoFilterPatch>,
    pub conditional_formats: Option<Vec<ConditionalFormat>>,
    pub charts: Option<Vec<Chart>>,
    pub data_validations: Option<Vec<DataValidation>>,
}
