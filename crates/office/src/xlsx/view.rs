use super::refs::{cell_name, column_letters};
use super::sheet_read::SheetBase;
use super::sheet_write::position_of_id;
use crate::error::Result;
use crate::limits::Limits;
use crate::model::{ColInfo, Sheet};
use crate::xml::{Container, Element, local, parse_xml, to_xml};

type Edit = (usize, usize, String);

const ORDER: [&str; 36] = [
    "sheetPr",
    "dimension",
    "sheetViews",
    "sheetFormatPr",
    "cols",
    "sheetData",
    "sheetCalcPr",
    "sheetProtection",
    "protectedRanges",
    "scenarios",
    "autoFilter",
    "sortState",
    "dataConsolidate",
    "customSheetViews",
    "mergeCells",
    "phoneticPr",
    "conditionalFormatting",
    "dataValidations",
    "hyperlinks",
    "printOptions",
    "pageMargins",
    "pageSetup",
    "headerFooter",
    "rowBreaks",
    "colBreaks",
    "customProperties",
    "cellWatches",
    "ignoredErrors",
    "smartTags",
    "drawing",
    "legacyDrawing",
    "legacyDrawingHF",
    "drawingHF",
    "picture",
    "oleObjects",
    "tableParts",
];

fn rank(name: &str) -> usize {
    ORDER.iter().position(|n| *n == name).unwrap_or(ORDER.len())
}

pub fn insertion_point(root: &Container, name: &str) -> usize {
    root.children
        .iter()
        .find(|span| rank(local(&span.name)) > rank(name))
        .map_or(root.content_end, |span| span.start)
}

fn existing<'a>(root: &'a Container, name: &str) -> Option<&'a crate::xml::Span> {
    root.children.iter().find(|span| local(&span.name) == name)
}

pub fn replace_or_insert(
    root: &Container,
    name: &str,
    replacement: Option<String>,
) -> Option<Edit> {
    match (existing(root, name), replacement) {
        (Some(span), Some(text)) => Some((span.start, span.end, text)),
        (Some(span), None) => Some((span.start, span.end, String::new())),
        (None, Some(text)) => {
            let at = insertion_point(root, name);
            Some((at, at, text))
        }
        (None, None) => None,
    }
}

fn col_attrs(info: &ColInfo, element: &mut Element) {
    for key in ["width", "customWidth", "hidden", "style"] {
        element.remove_attr(key);
    }
    if let Some(width) = info.width {
        element.set_attr("width", &width.to_string());
        element.set_attr("customWidth", "1");
    }
    if info.hidden == Some(true) {
        element.set_attr("hidden", "1");
    }
    if let Some(style) = info.s {
        element.set_attr("style", &style.to_string());
    }
}

pub fn cols_edit(
    xml: &str,
    root: &Container,
    base: &SheetBase,
    new: &Sheet,
    limits: &Limits,
) -> Result<Option<Edit>> {
    if new.cols == base.model.cols && new.col_ids.len() == base.model.col_ids.len() {
        return Ok(None);
    }
    let old = existing(root, "cols")
        .map(|span| parse_xml(span.slice(xml), limits))
        .transpose()?;
    let mut cols = Element::new("cols");
    let mut position = 1u32;
    while position as usize <= new.col_ids.len() {
        let id = &new.col_ids[position as usize - 1];
        if let Some(info) = new.cols.get(id) {
            let end = run_end(new, position, info);
            let mut element = old
                .as_ref()
                .and_then(|o| covering(o, position))
                .cloned()
                .unwrap_or_else(|| Element::new("col"));
            element.set_attr("min", &position.to_string());
            element.set_attr("max", &end.to_string());
            col_attrs(info, &mut element);
            cols.push(element);
            position = end;
        }
        position += 1;
    }
    for tail in old.iter().flat_map(Element::elements) {
        let max: u32 = tail.attr("max").and_then(|v| v.parse().ok()).unwrap_or(0);
        if max as usize > new.col_ids.len() && base.model.col_ids.len() < max as usize {
            let mut copy = tail.clone();
            let min = tail
                .attr("min")
                .and_then(|v| v.parse::<u32>().ok())
                .unwrap_or(1);
            copy.set_attr("min", &min.max(new.col_ids.len() as u32 + 1).to_string());
            cols.push(copy);
        }
    }
    let text = (!cols.children.is_empty()).then(|| to_xml(&cols));
    Ok(replace_or_insert(root, "cols", text))
}

fn run_end(sheet: &Sheet, start: u32, info: &ColInfo) -> u32 {
    let mut end = start;
    while (end as usize) < sheet.col_ids.len()
        && sheet.cols.get(&sheet.col_ids[end as usize]) == Some(info)
    {
        end += 1;
    }
    end
}

fn covering(cols: &Element, position: u32) -> Option<&Element> {
    cols.elements().find(|col| {
        let min = col
            .attr("min")
            .and_then(|v| v.parse::<u32>().ok())
            .unwrap_or(0);
        let max = col
            .attr("max")
            .and_then(|v| v.parse::<u32>().ok())
            .unwrap_or(0);
        (min..=max).contains(&position)
    })
}

pub fn merges_edit(root: &Container, base: &SheetBase, new: &Sheet) -> Option<Edit> {
    if new.merges == base.model.merges {
        return None;
    }
    let mut out = String::new();
    let mut count = 0;
    for merge in &new.merges {
        let (Some(r1), Some(c1), Some(r2), Some(c2)) = (
            position_of_id(&merge.from.row, &new.row_ids, 'r'),
            position_of_id(&merge.from.col, &new.col_ids, 'c'),
            position_of_id(&merge.to.row, &new.row_ids, 'r'),
            position_of_id(&merge.to.col, &new.col_ids, 'c'),
        ) else {
            continue;
        };
        out.push_str(&format!(
            "<mergeCell ref=\"{}:{}\"/>",
            cell_name(r1, c1),
            cell_name(r2, c2)
        ));
        count += 1;
    }
    let text = (count > 0).then(|| format!("<mergeCells count=\"{count}\">{out}</mergeCells>"));
    replace_or_insert(root, "mergeCells", text)
}

fn pane_xml(sheet: &Sheet) -> Option<String> {
    let (rows, cols) = (sheet.frozen.rows, sheet.frozen.cols);
    if rows == 0 && cols == 0 {
        return None;
    }
    let active = match (rows > 0, cols > 0) {
        (true, true) => "bottomRight",
        (true, false) => "bottomLeft",
        _ => "topRight",
    };
    let mut out = String::from("<pane");
    if cols > 0 {
        out.push_str(&format!(" xSplit=\"{cols}\""));
    }
    if rows > 0 {
        out.push_str(&format!(" ySplit=\"{rows}\""));
    }
    out.push_str(&format!(
        " topLeftCell=\"{}\" activePane=\"{active}\" state=\"frozen\"/>",
        cell_name(rows + 1, cols + 1)
    ));
    Some(out)
}

pub fn view_edit(
    xml: &str,
    root: &Container,
    base: &SheetBase,
    new: &Sheet,
    limits: &Limits,
) -> Result<Option<Edit>> {
    if new.frozen == base.model.frozen && new.show_grid == base.model.show_grid {
        return Ok(None);
    }
    let pane = pane_xml(new);
    let grid = if new.show_grid {
        String::new()
    } else {
        " showGridLines=\"0\"".to_owned()
    };
    let Some(span) = existing(root, "sheetViews") else {
        let text = format!(
            "<sheetViews><sheetView{grid} workbookViewId=\"0\">{}</sheetView></sheetViews>",
            pane.unwrap_or_default()
        );
        return Ok(replace_or_insert(root, "sheetViews", Some(text)));
    };
    let mut views = parse_xml(span.slice(xml), limits)?;
    if let Some(view) = views.child_mut("sheetView") {
        view.remove_child("pane");
        view.remove_attr("showGridLines");
        if !new.show_grid {
            view.set_attr("showGridLines", "0");
        }
        if let Some(pane) = pane {
            view.children
                .insert(0, crate::xml::Node::Element(parse_xml(&pane, limits)?));
        }
    }
    Ok(Some((span.start, span.end, to_xml(&views))))
}

pub fn tab_color_edit(
    xml: &str,
    root: &Container,
    base: &SheetBase,
    new: &Sheet,
    limits: &Limits,
) -> Result<Option<Edit>> {
    if new.tab_color == base.model.tab_color {
        return Ok(None);
    }
    let color = new.tab_color.as_deref().map(|hex| {
        format!(
            "<tabColor rgb=\"FF{}\"/>",
            hex.trim_start_matches('#').to_ascii_uppercase()
        )
    });
    let Some(span) = existing(root, "sheetPr") else {
        let text = color.map(|c| format!("<sheetPr>{c}</sheetPr>"));
        return Ok(replace_or_insert(root, "sheetPr", text));
    };
    let mut properties = parse_xml(span.slice(xml), limits)?;
    properties.remove_child("tabColor");
    if let Some(color) = color {
        properties
            .children
            .insert(0, crate::xml::Node::Element(parse_xml(&color, limits)?));
    }
    Ok(Some((span.start, span.end, to_xml(&properties))))
}

pub fn dimension_edit(root: &Container, new: &Sheet) -> Option<Edit> {
    let span = existing(root, "dimension")?;
    let rows = new
        .cells
        .keys()
        .filter_map(|k| position_of_id(k.split_once(':')?.0, &new.row_ids, 'r'))
        .max();
    let cols = new
        .cells
        .keys()
        .filter_map(|k| position_of_id(k.split_once(':')?.1, &new.col_ids, 'c'))
        .max();
    let text = match (rows, cols) {
        (Some(r), Some(c)) => format!("<dimension ref=\"A1:{}{}\"/>", column_letters(c), r),
        _ => "<dimension ref=\"A1\"/>".to_owned(),
    };
    Some((span.start, span.end, text))
}
