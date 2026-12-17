use std::collections::BTreeMap;

use crate::error::{OfficeError, Result};
use crate::model::{Sheet, SheetPatch, SpreadsheetModel, SpreadsheetPatch};

fn sheet_mut<'a>(model: &'a mut SpreadsheetModel, id: &str) -> Result<&'a mut Sheet> {
    model
        .sheets
        .iter_mut()
        .find(|sheet| sheet.id == id)
        .ok_or_else(|| OfficeError::Model(format!("unknown sheet {id}")))
}

fn merge_map<V: Clone>(target: &mut BTreeMap<String, V>, changes: &BTreeMap<String, Option<V>>) {
    for (key, value) in changes {
        match value {
            Some(value) => target.insert(key.clone(), value.clone()),
            None => target.remove(key),
        };
    }
}

fn apply_identity(sheet: &mut Sheet, patch: &SheetPatch) {
    if let Some(name) = &patch.name {
        sheet.name.clone_from(name);
    }
    if let Some(color) = &patch.tab_color {
        sheet.tab_color = (!color.is_empty()).then(|| color.clone());
    }
    if let Some(state) = &patch.state {
        sheet.state.clone_from(state);
    }
    if let Some(ids) = &patch.row_ids {
        sheet.row_ids.clone_from(ids);
    }
    if let Some(ids) = &patch.col_ids {
        sheet.col_ids.clone_from(ids);
    }
}

fn apply_features(sheet: &mut Sheet, patch: &SheetPatch) {
    if let Some(merges) = &patch.merges {
        sheet.merges.clone_from(merges);
    }
    if let Some(frozen) = patch.frozen {
        sheet.frozen = frozen;
    }
    if let Some(filter) = &patch.auto_filter {
        sheet.auto_filter.clone_from(&filter.filter);
    }
    if let Some(formats) = &patch.conditional_formats {
        sheet.conditional_formats.clone_from(formats);
    }
    if let Some(charts) = &patch.charts {
        sheet.charts.clone_from(charts);
    }
    if let Some(validations) = &patch.data_validations {
        sheet.data_validations.clone_from(validations);
    }
}

fn apply_sheet(sheet: &mut Sheet, patch: &SheetPatch) {
    apply_identity(sheet, patch);
    merge_map(&mut sheet.cells, &patch.cells);
    merge_map(&mut sheet.rows, &patch.rows);
    merge_map(&mut sheet.cols, &patch.cols);
    apply_features(sheet, patch);
}

pub fn apply_patch(model: &mut SpreadsheetModel, patch: &SpreadsheetPatch) -> Result<()> {
    model.styles.extend(patch.styles.iter().cloned());
    model
        .sheets
        .retain(|sheet| !patch.removed_sheets.contains(&sheet.id));
    model.sheets.extend(patch.added_sheets.iter().cloned());
    for sheet_patch in &patch.sheets {
        apply_sheet(sheet_mut(model, &sheet_patch.id)?, sheet_patch);
    }
    if let Some(order) = &patch.sheet_order {
        let mut ordered = Vec::with_capacity(order.len());
        for id in order {
            ordered.push(sheet_mut(model, id)?.clone());
        }
        if ordered.len() != model.sheets.len() {
            return Err(OfficeError::Model(
                "the sheet order does not list every sheet".into(),
            ));
        }
        model.sheets = ordered;
    }
    if let Some(names) = &patch.defined_names {
        model.defined_names.clone_from(names);
    }
    if let Some(active) = &patch.active_sheet {
        model.active_sheet.clone_from(active);
    }
    if !model
        .sheets
        .iter()
        .any(|sheet| sheet.id == model.active_sheet)
    {
        model.active_sheet = model
            .sheets
            .first()
            .map(|s| s.id.clone())
            .unwrap_or_default();
    }
    Ok(())
}
