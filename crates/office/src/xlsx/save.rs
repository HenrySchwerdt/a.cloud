use std::collections::HashMap;

use super::chart_save::write_charts;
use super::sheet_read::SheetBase;
use super::sheet_write::{Patch, blank_sheet_xml, empty_sheet, patch_sheet};
use super::structure::rewrite_structure;
use super::styles::append_styles;
use super::workbook::{Workbook, read_workbook};
use crate::content_types::{ensure_override, remove_override};
use crate::error::{OfficeError, Result};
use crate::limits::Limits;
use crate::model::{Sheet, SpreadsheetModel};
use crate::package::Package;

pub fn save(package: &mut Package, model: &SpreadsheetModel, limits: &Limits) -> Result<()> {
    let mut workbook = read_workbook(package, limits)?;
    let base_styles = check_styles(&workbook, model)?;
    let mut changed = false;
    let mut new_sheets: Vec<(String, String)> = Vec::new();
    let known: HashMap<String, usize> = workbook
        .sheets
        .iter()
        .enumerate()
        .map(|(i, s)| (s.model.id.clone(), i))
        .collect();
    for sheet in &model.sheets {
        match known.get(&sheet.id) {
            Some(index) if workbook.sheets[*index].model == *sheet => {}
            Some(index) => {
                save_existing(package, &mut workbook, *index, sheet, limits)?;
                changed = true;
            }
            None => {
                new_sheets.push((sheet.id.clone(), render_new(&mut workbook, sheet, limits)?));
                changed = true;
            }
        }
    }
    save_styles(package, &workbook, model, base_styles)?;
    save_dxfs(package, &workbook)?;
    if !workbook.strings.added.is_empty() {
        write_strings(package, &mut workbook)?;
    }
    let structure_changed = rewrite_structure(package, &mut workbook, model, new_sheets, limits)?;
    if changed || structure_changed {
        drop_calc_chain(package, &mut workbook)?;
    }
    if model.active_sheet != workbook.active {
        super::active::activate(package, &workbook, model)?;
    }
    workbook.rels.store(package, &workbook.part)
}

fn check_styles(workbook: &Workbook, model: &SpreadsheetModel) -> Result<usize> {
    let base_styles = workbook.styles.len();
    if model.styles.len() < base_styles || model.styles[..base_styles] != workbook.styles[..] {
        return Err(OfficeError::Model(
            "styles that came from the file cannot change, only new ones are added".into(),
        ));
    }
    Ok(base_styles)
}

fn save_styles(
    package: &mut Package,
    workbook: &Workbook,
    model: &SpreadsheetModel,
    base_styles: usize,
) -> Result<()> {
    let added = &model.styles[base_styles..];
    if !added.is_empty() {
        let part = workbook
            .styles_part
            .clone()
            .ok_or_else(|| OfficeError::Package("no styles part".into()))?;
        let xml = append_styles(
            &workbook.styles_xml,
            &workbook.styles_root,
            base_styles,
            added,
        )?;
        package.set(&part, xml.into_bytes())?;
    }
    Ok(())
}

fn write_strings(package: &mut Package, workbook: &mut Workbook) -> Result<()> {
    match workbook.strings_part.clone() {
        Some(part) => {
            let xml = workbook.strings.patch(&package.read_text(&part)?)?;
            package.set(&part, xml.into_bytes())
        }
        None => {
            let part = "xl/sharedStrings.xml";
            let body = workbook.strings.added.concat();
            let count = workbook.strings.entries.len();
            let xml = format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<sst xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" count=\"{count}\" uniqueCount=\"{count}\">{body}</sst>"
            );
            package.set(part, xml.into_bytes())?;
            ensure_override(
                package,
                part,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml",
            )?;
            workbook.rels.internal_id(
                "http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings",
                "sharedStrings.xml",
            );
            Ok(())
        }
    }
}

fn drop_calc_chain(package: &mut Package, workbook: &mut Workbook) -> Result<()> {
    let Some(rel) = workbook.rels.first_of("calcChain").cloned() else {
        return Ok(());
    };
    let part = crate::rels::resolve_target(&workbook.part, &rel.target);
    package.remove(&part);
    workbook.rels.items.retain(|item| item.id != rel.id);
    workbook.rels.changed = true;
    remove_override(package, &part)
}

fn save_dxfs(package: &mut Package, workbook: &Workbook) -> Result<()> {
    let Some(part) = workbook.styles_part.clone() else {
        return Ok(());
    };
    if workbook.dxfs.added.is_empty() {
        return Ok(());
    }
    let xml = package.read_text(&part)?;
    if let Some(next) = super::features::dxfs_part(&xml, &workbook.dxfs)? {
        package.set(&part, next.into_bytes())?;
    }
    Ok(())
}

fn save_existing(
    package: &mut Package,
    workbook: &mut Workbook,
    index: usize,
    sheet: &Sheet,
    limits: &Limits,
) -> Result<()> {
    let xml = {
        let base = &workbook.sheets[index];
        let mut patch = Patch {
            base,
            strings: &mut workbook.strings,
            limits,
            dxfs: &mut workbook.dxfs,
        };
        patch_sheet(&mut patch, sheet)?
    };
    let part = workbook.sheets[index].part.clone();
    let charts = &workbook.sheets[index].model.charts;
    let xml = write_charts(package, &part, xml, charts, &sheet.charts, limits)?;
    package.set(&part, xml.into_bytes())
}

fn render_new(workbook: &mut Workbook, sheet: &Sheet, limits: &Limits) -> Result<String> {
    let base = SheetBase {
        part: String::new(),
        xml: blank_sheet_xml(),
        model: empty_sheet(&sheet.id, &sheet.name),
        row_spans: HashMap::new(),
        groups: HashMap::new(),
    };
    let mut patch = Patch {
        base: &base,
        strings: &mut workbook.strings,
        limits,
        dxfs: &mut workbook.dxfs,
    };
    patch_sheet(&mut patch, sheet)
}
