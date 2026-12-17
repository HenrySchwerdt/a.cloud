use super::color::{fill_element, replace_fill};
use super::shape_table::patch_cell;
use super::text_write::emit_body;
use super::writer::{HYPERLINK_REL, Writer};
use crate::model::{TableCell, TableRow};
use crate::xml::{Element, Node};

const FILLS: [&str; 6] = [
    "noFill",
    "solidFill",
    "gradFill",
    "blipFill",
    "pattFill",
    "grpFill",
];

pub(super) fn column_ids(base_id: &str, count: usize, ids: Option<&Vec<String>>) -> Vec<String> {
    match ids {
        Some(ids) if ids.len() == count => ids.clone(),
        _ => (0..count).map(|i| format!("{base_id}.c{i}")).collect(),
    }
}

pub(super) struct Before<'a> {
    pub ids: &'a [String],
    pub rows: &'a [TableRow],
}

pub(super) struct After<'a> {
    pub ids: &'a [String],
    pub widths: &'a [i64],
    pub rows: &'a [TableRow],
}

fn named<'a>(element: &'a Element, name: &'a str) -> impl Iterator<Item = &'a Element> {
    element.elements().filter(move |e| e.local_name() == name)
}

fn template_for(rows: &[TableRow], wanted: &[Option<usize>]) -> Vec<usize> {
    let mut picked = Vec::with_capacity(wanted.len());
    let mut last: Option<usize> = None;
    for (index, source) in wanted.iter().enumerate() {
        let chosen = source
            .or(last)
            .or_else(|| wanted[index..].iter().flatten().next().copied())
            .unwrap_or(0)
            .min(rows.len().saturating_sub(1));
        last = Some(chosen);
        picked.push(chosen);
    }
    picked
}

pub(super) fn restructure(
    writer: &mut Writer<'_>,
    table: &mut Element,
    before: &Before<'_>,
    after: &After<'_>,
) {
    let old_rows: Vec<Element> = named(table, "tr").cloned().collect();
    let old_grid: Vec<Element> = table
        .child("tblGrid")
        .map(|g| g.elements().cloned().collect())
        .unwrap_or_default();
    if old_rows.is_empty() || old_grid.is_empty() || before.rows.is_empty() {
        return;
    }
    let wanted: Vec<Option<usize>> = after
        .rows
        .iter()
        .map(|row| before.rows.iter().position(|r| r.id == row.id))
        .collect();
    let templates = template_for(before.rows, &wanted);
    let built: Vec<Element> = after
        .rows
        .iter()
        .zip(wanted.iter().zip(templates))
        .map(|(row, (source, template))| {
            let template = template.min(old_rows.len() - 1);
            build_row(
                writer,
                &old_rows[template],
                (&before.rows[template], source.is_some()),
                (before.ids, after.ids),
                row,
            )
        })
        .collect();
    if let Some(grid) = table.child_mut("tblGrid") {
        grid.children = after
            .ids
            .iter()
            .zip(after.widths)
            .enumerate()
            .map(|(index, (id, width))| {
                let at = before
                    .ids
                    .iter()
                    .position(|o| o == id)
                    .unwrap_or_else(|| index.saturating_sub(1).min(old_grid.len() - 1));
                let mut column = old_grid[at.min(old_grid.len() - 1)].clone();
                column.set_attr("w", &width.to_string());
                column.children.clear();
                Node::Element(column)
            })
            .collect();
    }
    table
        .children
        .retain(|n| !matches!(n, Node::Element(e) if e.local_name() == "tr"));
    table.children.extend(built.into_iter().map(Node::Element));
}

fn build_row(
    writer: &mut Writer<'_>,
    template: &Element,
    source: (&TableRow, bool),
    ids: (&[String], &[String]),
    row: &TableRow,
) -> Element {
    let (old_row, existing) = source;
    let (old_ids, new_ids) = ids;
    let cells: Vec<&Element> = named(template, "tc").collect();
    let mut tr = template.clone();
    tr.children
        .retain(|n| !matches!(n, Node::Element(e) if e.local_name() == "tc"));
    tr.set_attr("h", &row.height.to_string());
    let mut previous = 0usize;
    for (index, cell) in row.cells.iter().enumerate() {
        let source_column = new_ids
            .get(index)
            .and_then(|id| old_ids.iter().position(|o| o == id));
        let position = source_column
            .unwrap_or(previous)
            .min(cells.len().saturating_sub(1));
        previous = position;
        let Some(base) = cells.get(position) else {
            continue;
        };
        let mut tc = (*base).clone();
        match old_row.cells.get(position) {
            Some(old_cell) if existing && source_column.is_some() => {
                patch_cell(writer, &mut tc, old_cell, cell);
            }
            _ => fresh_cell(writer, &mut tc, cell),
        }
        tr.children.push(Node::Element(tc));
    }
    tr
}

fn fresh_cell(writer: &mut Writer<'_>, tc: &mut Element, cell: &TableCell) {
    for key in ["gridSpan", "rowSpan", "hMerge", "vMerge"] {
        tc.remove_attr(key);
    }
    let rels = &mut writer.rels;
    let mut links = |target: &str| rels.external_id(target, HYPERLINK_REL);
    let body = emit_body("a:txBody", None, &cell.text, &mut links);
    tc.remove_child("txBody");
    tc.children.insert(0, Node::Element(body));
    if tc.child("tcPr").is_none() {
        tc.push(Element::new("a:tcPr"));
    }
    let replacement = cell
        .fill
        .as_ref()
        .and_then(|fill| fill_element(fill, writer.opaques, &writer.limits));
    if let Some(properties) = tc.child_mut("tcPr") {
        match replacement {
            Some(fill) => replace_fill(properties, fill),
            None => properties
                .children
                .retain(|n| !matches!(n, Node::Element(e) if FILLS.contains(&e.local_name()))),
        }
    }
}
