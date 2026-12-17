use std::collections::{BTreeMap, HashMap, HashSet};

use super::cell_write::build_cell;
use super::cells::position_of;
use super::features::{Dxfs, conditional_edits};
use super::filters::auto_filter_edit;
use super::refs::cell_name;
use super::sheet_read::SheetBase;
use super::strings::SharedStrings;
use super::validations::data_validations_edit;
use super::view::{
    cols_edit, dimension_edit, insertion_point, merges_edit, replace_or_insert, tab_color_edit,
    view_edit,
};
use crate::error::Result;
use crate::limits::Limits;
use crate::model::{Cell, Sheet};
use crate::xml::{Element, Span, container, parse_xml, splice, to_xml};

pub fn position_of_id(id: &str, ids: &[String], prefix: char) -> Option<u32> {
    if let Some(index) = ids.iter().position(|candidate| candidate == id) {
        return Some(index as u32 + 1);
    }
    let number: u32 = id.strip_prefix(prefix)?.parse().ok()?;
    (number as usize > ids.len()).then_some(number)
}

pub fn id_at(position: u32, ids: &[String], prefix: char) -> String {
    ids.get(position as usize - 1)
        .cloned()
        .unwrap_or_else(|| format!("{prefix}{position}"))
}

type Rows = BTreeMap<u32, Vec<(u32, String)>>;

pub fn group_rows(sheet: &Sheet) -> Rows {
    let mut rows: Rows = BTreeMap::new();
    for key in sheet.cells.keys() {
        let Some((row, col)) = key.split_once(':') else {
            continue;
        };
        let (Some(r), Some(c)) = (
            position_of_id(row, &sheet.row_ids, 'r'),
            position_of_id(col, &sheet.col_ids, 'c'),
        ) else {
            continue;
        };
        rows.entry(r).or_default().push((c, key.clone()));
    }
    for cells in rows.values_mut() {
        cells.sort();
    }
    rows
}

pub struct Patch<'a> {
    pub base: &'a SheetBase,
    pub strings: &'a mut SharedStrings,
    pub limits: &'a Limits,
    pub dxfs: &'a mut Dxfs,
}

fn forced_keys(base: &SheetBase, new: &Sheet) -> HashSet<String> {
    let mut forced = HashSet::new();
    for keys in base.groups.values() {
        let touched = keys
            .iter()
            .any(|key| base.model.cells.get(key) != new.cells.get(key));
        if touched {
            forced.extend(keys.iter().cloned());
        }
    }
    forced
}

fn row_unchanged(
    patch: &Patch<'_>,
    new: &Sheet,
    row: u32,
    cells: &[(u32, String)],
    forced: &HashSet<String>,
) -> bool {
    let base = &patch.base.model;
    let id = id_at(row, &new.row_ids, 'r');
    let Some(old_position) = position_of_id(&id, &base.row_ids, 'r') else {
        return false;
    };
    if old_position != row || new.rows.get(&id) != base.rows.get(&id) {
        return false;
    }
    let old = group_rows(base);
    let old_cells = old.get(&row).map(Vec::as_slice).unwrap_or(&[]);
    if old_cells.len() != cells.len() {
        return false;
    }
    cells
        .iter()
        .zip(old_cells)
        .all(|((c, key), (old_c, old_key))| {
            c == old_c
                && key == old_key
                && new.cells.get(key) == base.cells.get(key)
                && !forced.contains(key)
                && id_at(*c, &new.col_ids, 'c') == id_at(*old_c, &base.col_ids, 'c')
        })
}

fn update_row_attrs(element: &mut Element, position: u32, info: Option<&crate::model::RowInfo>) {
    element.set_attr("r", &position.to_string());
    for key in ["spans", "ht", "customHeight", "hidden", "customFormat", "s"] {
        element.remove_attr(key);
    }
    let Some(info) = info else { return };
    if let Some(height) = info.height {
        element.set_attr("ht", &height.to_string());
        element.set_attr("customHeight", "1");
    }
    if info.hidden == Some(true) {
        element.set_attr("hidden", "1");
    }
    if let Some(style) = info.s {
        element.set_attr("s", &style.to_string());
        element.set_attr("customFormat", "1");
    }
}

fn base_cells(patch: &Patch<'_>, row_element: &Element) -> HashMap<String, Element> {
    let base = &patch.base.model;
    let mut found = HashMap::new();
    let mut last = 0;
    for cell in row_element.elements().filter(|e| e.local_name() == "c") {
        let (_, column) = position_of(cell, last, 0);
        last = column;
        found.insert(id_at(column, &base.col_ids, 'c'), cell.clone());
    }
    found
}

fn build_row(
    patch: &mut Patch<'_>,
    new: &Sheet,
    row: u32,
    cells: &[(u32, String)],
    forced: &HashSet<String>,
) -> Result<Element> {
    let id = id_at(row, &new.row_ids, 'r');
    let base_row = patch
        .base
        .row_spans
        .get(&id)
        .map(|span| parse_xml(span.slice(&patch.base.xml), patch.limits))
        .transpose()?;
    let mut element = Element::new("row");
    if let Some(base_row) = &base_row {
        element.attrs = base_row.attrs.clone();
    }
    update_row_attrs(&mut element, row, new.rows.get(&id));
    let old = base_row
        .as_ref()
        .map(|r| base_cells(patch, r))
        .unwrap_or_default();
    for (column, key) in cells {
        let Some(cell) = new.cells.get(key) else {
            continue;
        };
        let col_name = id_at(*column, &new.col_ids, 'c');
        let base_element = old.get(&col_name);
        let base_cell: Option<&Cell> = patch.base.model.cells.get(key);
        let unchanged = base_cell == Some(cell) && !forced.contains(key);
        let built = match (base_element, unchanged) {
            (Some(existing), true) => {
                let mut copy = existing.clone();
                copy.set_attr("r", &cell_name(row, *column));
                copy
            }
            _ => build_cell(cell, base_element, (row, *column), patch.strings),
        };
        element.push(built);
    }
    Ok(element)
}

fn row_ids_with_info(new: &Sheet) -> Vec<u32> {
    new.rows
        .keys()
        .filter_map(|id| position_of_id(id, &new.row_ids, 'r'))
        .collect()
}

pub fn patch_sheet(patch: &mut Patch<'_>, new: &Sheet) -> Result<String> {
    let xml = patch.base.xml.clone();
    let forced = forced_keys(patch.base, new);
    let rows = group_rows(new);
    let kept = patch
        .base
        .row_spans
        .keys()
        .filter_map(|id| position_of_id(id, &new.row_ids, 'r'));
    let mut positions: Vec<u32> = rows
        .keys()
        .copied()
        .chain(row_ids_with_info(new))
        .chain(kept)
        .collect();
    positions.sort_unstable();
    positions.dedup();
    let mut content = String::new();
    for row in positions {
        let cells = rows.get(&row).map(Vec::as_slice).unwrap_or(&[]);
        let id = id_at(row, &new.row_ids, 'r');
        let span: Option<&Span> = patch.base.row_spans.get(&id);
        match span.filter(|_| row_unchanged(patch, new, row, cells, &forced)) {
            Some(span) => content.push_str(span.slice(&xml)),
            None => content.push_str(&to_xml(&build_row(patch, new, row, cells, &forced)?)),
        }
    }
    let data = container(&xml, &["worksheet", "sheetData"])?;
    let mut edits = vec![data.replace_content(content)];
    let root = container(&xml, &["worksheet"])?;
    edits.extend(cols_edit(&xml, &root, patch.base, new, patch.limits)?);
    edits.extend(merges_edit(&root, patch.base, new));
    edits.extend(view_edit(&xml, &root, patch.base, new, patch.limits)?);
    edits.extend(tab_color_edit(&xml, &root, patch.base, new, patch.limits)?);
    edits.extend(auto_filter_edit(
        &root,
        &patch.base.model,
        new,
        replace_or_insert,
    ));
    let at = insertion_point(&root, "conditionalFormatting");
    edits.extend(conditional_edits(
        &xml,
        &root,
        &patch.base.model,
        new,
        patch.dxfs,
        at,
        patch.limits,
    )?);
    edits.extend(data_validations_edit(
        &root,
        &patch.base.model,
        new,
        replace_or_insert,
    ));
    edits.extend(dimension_edit(&root, new));
    Ok(splice(&xml, &mut edits))
}

pub fn blank_sheet_xml() -> String {
    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheetData/></worksheet>".to_owned()
}

pub fn empty_sheet(id: &str, name: &str) -> Sheet {
    Sheet {
        id: id.to_owned(),
        name: name.to_owned(),
        state: "visible".into(),
        tab_color: None,
        row_ids: Vec::new(),
        col_ids: Vec::new(),
        cells: BTreeMap::new(),
        rows: BTreeMap::new(),
        cols: BTreeMap::new(),
        merges: Vec::new(),
        frozen: Default::default(),
        show_grid: true,
        default_row_height: 15.0,
        default_col_width: 8.43,
        auto_filter: None,
        conditional_formats: Vec::new(),
        charts: Vec::new(),
        data_validations: Vec::new(),
    }
}
