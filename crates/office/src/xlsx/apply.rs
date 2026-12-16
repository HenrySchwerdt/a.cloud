use crate::error::{OfficeError, Result};
use crate::model::{Sheet, SheetPatch, SpreadsheetModel, SpreadsheetPatch};

fn sheet_mut<'a>(model: &'a mut SpreadsheetModel, id: &str) -> Result<&'a mut Sheet> {
    model
        .sheets
        .iter_mut()
        .find(|sheet| sheet.id == id)
        .ok_or_else(|| OfficeError::Model(format!("unknown sheet {id}")))
}

fn apply_sheet(sheet: &mut Sheet, patch: &SheetPatch) {
    if let Some(name) = &patch.name {
        sheet.name.clone_from(name);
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
    for (key, cell) in &patch.cells {
        match cell {
            Some(cell) => sheet.cells.insert(key.clone(), cell.clone()),
            None => sheet.cells.remove(key),
        };
    }
    for (key, info) in &patch.rows {
        match info {
            Some(info) => sheet.rows.insert(key.clone(), info.clone()),
            None => sheet.rows.remove(key),
        };
    }
    for (key, info) in &patch.cols {
        match info {
            Some(info) => sheet.cols.insert(key.clone(), info.clone()),
            None => sheet.cols.remove(key),
        };
    }
    if let Some(merges) = &patch.merges {
        sheet.merges.clone_from(merges);
    }
    if let Some(frozen) = patch.frozen {
        sheet.frozen = frozen;
    }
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
