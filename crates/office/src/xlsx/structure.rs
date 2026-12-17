use super::workbook::Workbook;
use crate::content_types::ensure_override;
use crate::error::{OfficeError, Result};
use crate::limits::Limits;
use crate::model::{DefinedName, Sheet, SpreadsheetModel};
use crate::package::Package;
use crate::xml::{Element, Span, container, local, parse_xml, splice, to_xml};

const SHEET_TYPE: &str =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";
const SHEET_REL: &str =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet";
const AFTER_NAMES: [&str; 10] = [
    "calcPr",
    "oleSize",
    "customWorkbookViews",
    "pivotCaches",
    "smartTagPr",
    "smartTagTypes",
    "webPublishing",
    "fileRecoveryPr",
    "webPublishObjects",
    "extLst",
];

struct Slot {
    id: String,
    is_worksheet: bool,
    element: Element,
}

fn sheet_id_of(element: &Element) -> String {
    format!("s{}", element.attr("sheetId").unwrap_or_default())
}

fn worksheet_ids(workbook: &Workbook) -> Vec<String> {
    workbook.sheets.iter().map(|s| s.model.id.clone()).collect()
}

fn needs_recalculation(model: &SpreadsheetModel) -> bool {
    model.sheets.iter().any(|sheet| {
        sheet
            .cells
            .values()
            .any(|cell| cell.f.is_some() && cell.v.is_none() && cell.e.is_none())
    })
}

pub fn rewrite_structure(
    package: &mut Package,
    workbook: &mut Workbook,
    model: &SpreadsheetModel,
    added: Vec<(String, String)>,
    limits: &Limits,
) -> Result<bool> {
    let base_ids = worksheet_ids(workbook);
    let model_ids: Vec<String> = model.sheets.iter().map(|s| s.id.clone()).collect();
    let names_changed = model.defined_names != workbook.defined_names;
    let renamed = model.sheets.iter().any(|s| {
        workbook
            .sheets
            .iter()
            .find(|b| b.model.id == s.id)
            .is_some_and(|b| b.model.name != s.name || b.model.state != s.state)
    });
    let recalc = needs_recalculation(model);
    if base_ids == model_ids && !names_changed && !renamed && !recalc {
        return Ok(false);
    }
    let mut slots = read_slots(workbook, limits)?;
    let removed: Vec<String> = base_ids
        .iter()
        .filter(|id| !model_ids.contains(id))
        .cloned()
        .collect();
    for id in &removed {
        remove_sheet(package, workbook, id)?;
    }
    slots.retain(|slot| !removed.contains(&slot.id));
    apply_renames(&mut slots, &model.sheets);
    for (id, xml) in added {
        let sheet = model
            .sheets
            .iter()
            .find(|s| s.id == id)
            .ok_or_else(|| OfficeError::Model("sheet".into()))?;
        slots.push(add_sheet(package, workbook, sheet, xml, &slots)?);
    }
    reorder(&mut slots, &model_ids);
    write_workbook(package, workbook, &slots, model, recalc, limits)?;
    Ok(true)
}

fn read_slots(workbook: &Workbook, limits: &Limits) -> Result<Vec<Slot>> {
    let known = worksheet_ids(workbook);
    workbook
        .sheets_container
        .children
        .iter()
        .map(|span| {
            let element = parse_xml(span.slice(&workbook.xml), limits)?;
            let id = sheet_id_of(&element);
            Ok(Slot {
                is_worksheet: known.contains(&id),
                id,
                element,
            })
        })
        .collect()
}

fn apply_renames(slots: &mut [Slot], sheets: &[Sheet]) {
    for slot in slots.iter_mut().filter(|s| s.is_worksheet) {
        let Some(sheet) = sheets.iter().find(|s| s.id == slot.id) else {
            continue;
        };
        slot.element.set_attr("name", &sheet.name);
        slot.element.remove_attr("state");
        if sheet.state != "visible" {
            slot.element.set_attr("state", &sheet.state);
        }
    }
}

fn reorder(slots: &mut [Slot], model_ids: &[String]) {
    let positions: Vec<usize> = slots
        .iter()
        .enumerate()
        .filter(|(_, s)| s.is_worksheet)
        .map(|(i, _)| i)
        .collect();
    let mut worksheets: Vec<Element> = Vec::new();
    let mut ids: Vec<String> = Vec::new();
    for index in &positions {
        ids.push(slots[*index].id.clone());
        worksheets.push(slots[*index].element.clone());
    }
    let mut order: Vec<usize> = (0..ids.len()).collect();
    order.sort_by_key(|i| {
        model_ids
            .iter()
            .position(|m| *m == ids[*i])
            .unwrap_or(usize::MAX)
    });
    for (slot_index, source) in positions.iter().zip(order) {
        slots[*slot_index].element = worksheets[source].clone();
        slots[*slot_index].id = ids[source].clone();
    }
}

fn remove_sheet(package: &mut Package, workbook: &mut Workbook, id: &str) -> Result<()> {
    let Some(header) = workbook.headers.iter().find(|h| h.id == id) else {
        return Ok(());
    };
    let part = header.part.clone();
    package.remove(&part);
    workbook
        .rels
        .items
        .retain(|rel| crate::rels::resolve_target(&workbook.part, &rel.target) != part);
    workbook.rels.changed = true;
    crate::content_types::remove_override(package, &part)
}

fn add_sheet(
    package: &mut Package,
    workbook: &mut Workbook,
    sheet: &Sheet,
    xml: String,
    slots: &[Slot],
) -> Result<Slot> {
    let mut number = 1;
    while package.contains(&format!("xl/worksheets/sheet{number}.xml")) {
        number += 1;
    }
    let part = format!("xl/worksheets/sheet{number}.xml");
    package.set(&part, xml.into_bytes())?;
    ensure_override(package, &part, SHEET_TYPE)?;
    let rel_id = workbook
        .rels
        .internal_id(SHEET_REL, &format!("worksheets/sheet{number}.xml"));
    let used: Vec<u32> = slots
        .iter()
        .filter_map(|s| s.element.attr("sheetId")?.parse::<u32>().ok())
        .collect();
    let wanted = sheet
        .id
        .strip_prefix('s')
        .and_then(|digits| digits.parse::<u32>().ok())
        .filter(|number| *number > 0 && !used.contains(number));
    let next = wanted.unwrap_or_else(|| used.iter().max().copied().unwrap_or(0) + 1);
    let mut element = Element::new("sheet");
    element.set_attr("name", &sheet.name);
    element.set_attr("sheetId", &next.to_string());
    if sheet.state != "visible" {
        element.set_attr("state", &sheet.state);
    }
    element.set_attr("r:id", &rel_id);
    Ok(Slot {
        id: sheet.id.clone(),
        is_worksheet: true,
        element,
    })
}

fn names_xml(workbook: &Workbook, slots: &[Slot], names: &[DefinedName]) -> Result<Option<String>> {
    let base: Vec<Element> = workbook
        .root
        .child("definedNames")
        .map(|n| n.elements().cloned().collect())
        .unwrap_or_default();
    let mut out = Element::new("definedNames");
    for name in names {
        let Some(local_id) = (match &name.sheet {
            Some(sheet) => slots.iter().position(|s| &s.id == sheet).map(Some),
            None => Some(None),
        }) else {
            continue;
        };
        let original = base.iter().find(|b| {
            b.attr("name") == Some(&name.name)
                && name.sheet.is_some() == b.attr("localSheetId").is_some()
        });
        let mut element = original
            .cloned()
            .unwrap_or_else(|| Element::new("definedName"));
        element.children.clear();
        element.set_attr("name", &name.name);
        element.remove_attr("localSheetId");
        if let Some(index) = local_id {
            element.set_attr("localSheetId", &index.to_string());
        }
        element
            .children
            .push(crate::xml::Node::Text(name.reference.clone()));
        out.push(element);
    }
    Ok((!out.children.is_empty()).then(|| to_xml(&out)))
}

fn edit_for(
    workbook: &Workbook,
    name: &str,
    replacement: Option<String>,
    before: &[&str],
) -> Result<Option<(usize, usize, String)>> {
    let root = container(&workbook.xml, &["workbook"])?;
    let found: Option<&Span> = root.children.iter().find(|s| local(&s.name) == name);
    Ok(match (found, replacement) {
        (Some(span), Some(text)) => Some((span.start, span.end, text)),
        (Some(span), None) => Some((span.start, span.end, String::new())),
        (None, Some(text)) => {
            let at = root
                .children
                .iter()
                .find(|s| before.contains(&local(&s.name)))
                .map_or(root.content_end, |s| s.start);
            Some((at, at, text))
        }
        (None, None) => None,
    })
}

fn write_workbook(
    package: &mut Package,
    workbook: &mut Workbook,
    slots: &[Slot],
    model: &SpreadsheetModel,
    recalc: bool,
    _limits: &Limits,
) -> Result<()> {
    let sheets_xml: String = slots.iter().map(|s| to_xml(&s.element)).collect();
    let mut edits = vec![workbook.sheets_container.replace_content(sheets_xml)];
    let names = names_xml(workbook, slots, &model.defined_names)?;
    edits.extend(edit_for(workbook, "definedNames", names, &AFTER_NAMES)?);
    if recalc {
        let calc = match workbook.root.child("calcPr") {
            Some(existing) => {
                let mut copy = existing.clone();
                copy.set_attr("fullCalcOnLoad", "1");
                to_xml(&copy)
            }
            None => "<calcPr fullCalcOnLoad=\"1\"/>".to_owned(),
        };
        edits.extend(edit_for(workbook, "calcPr", Some(calc), &AFTER_NAMES[1..])?);
    }
    let xml = splice(&workbook.xml, &mut edits);
    package.set(&workbook.part, xml.into_bytes())
}
