use super::workbook::Workbook;
use crate::error::{OfficeError, Result};
use crate::model::SpreadsheetModel;
use crate::package::Package;
use crate::xml::{Element, parse_xml};

fn set_attribute(xml: &str, tag: &str, name: &str, value: Option<&str>) -> String {
    let Some(start) = xml.find(tag) else {
        return xml.to_owned();
    };
    let Some(length) = xml[start..].find('>') else {
        return xml.to_owned();
    };
    let end = start + length;
    let opening = &xml[start..end];
    let (body, closing) = match opening.strip_suffix('/') {
        Some(body) => (body, "/"),
        None => (opening, ""),
    };
    let needle = format!(" {name}=\"");
    let cleaned = match body.find(&needle) {
        Some(at) => {
            let value_start = at + needle.len();
            let value_end = body[value_start..]
                .find('"')
                .map_or(body.len(), |e| value_start + e + 1);
            format!("{}{}", &body[..at], &body[value_end..])
        }
        None => body.to_owned(),
    };
    let added = value
        .map(|v| format!(" {name}=\"{v}\""))
        .unwrap_or_default();
    format!(
        "{}{}{}{}{}",
        &xml[..start],
        cleaned,
        added,
        closing,
        &xml[end..]
    )
}

fn select(package: &mut Package, part: &str, selected: bool) -> Result<()> {
    let xml = package.read_text(part)?;
    let updated = set_attribute(&xml, "<sheetView ", "tabSelected", selected.then_some("1"));
    if updated != xml {
        package.set(part, updated.into_bytes())?;
    }
    Ok(())
}

pub fn activate(
    package: &mut Package,
    workbook: &Workbook,
    model: &SpreadsheetModel,
) -> Result<()> {
    let target = model
        .sheets
        .iter()
        .find(|sheet| sheet.id == model.active_sheet)
        .ok_or_else(|| OfficeError::Model("the active sheet does not exist".into()))?;
    let text = package.read_text(&workbook.part)?;
    let root: Element = parse_xml(&text, &crate::limits::Limits::STANDARD)?;
    let position = root
        .child("sheets")
        .into_iter()
        .flat_map(Element::elements)
        .position(|sheet| sheet.attr("name") == Some(&target.name))
        .ok_or_else(|| OfficeError::Model("the active sheet is not in the workbook".into()))?;
    let updated = if text.contains("<workbookView") {
        set_attribute(
            &text,
            "<workbookView",
            "activeTab",
            Some(&position.to_string()),
        )
    } else {
        text.replacen(
            "<sheets",
            &format!("<bookViews><workbookView activeTab=\"{position}\"/></bookViews><sheets"),
            1,
        )
    };
    package.set(&workbook.part, updated.into_bytes())?;
    for header in &workbook.headers {
        if header.id == workbook.active {
            select(package, &header.part, false)?;
        }
    }
    let part = package_part_of(package, &root, &target.name, workbook)?;
    select(package, &part, true)
}

fn package_part_of(
    package: &Package,
    root: &Element,
    name: &str,
    workbook: &Workbook,
) -> Result<String> {
    let rel_id = root
        .child("sheets")
        .into_iter()
        .flat_map(Element::elements)
        .find(|sheet| sheet.attr("name") == Some(name))
        .and_then(|sheet| sheet.attr("id").map(str::to_owned))
        .ok_or_else(|| OfficeError::Model("sheet".into()))?;
    let rel = workbook
        .rels
        .find(&rel_id)
        .ok_or_else(|| OfficeError::Model("sheet relationship".into()))?;
    let part = crate::rels::resolve_target(&workbook.part, &rel.target);
    package
        .contains(&part)
        .then_some(part)
        .ok_or_else(|| OfficeError::Model("sheet part".into()))
}
