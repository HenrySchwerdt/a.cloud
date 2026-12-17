use super::color::{fill_element, replace_fill};
use super::text_write::emit_body;
use super::writer::{HYPERLINK_REL, NS, Writer};
use crate::error::{OfficeError, Result};
use crate::model::{Shape, TableCell, TableRow};
use crate::xml::{Element, Node};

fn set_grid(table: &mut Element, columns: &[i64]) {
    let Some(grid) = table.child_mut("tblGrid") else {
        return;
    };
    for (cell, width) in grid
        .children
        .iter_mut()
        .filter_map(|n| match n {
            Node::Element(e) => Some(e),
            Node::Text(_) => None,
        })
        .zip(columns)
    {
        cell.set_attr("w", &width.to_string());
    }
}

pub(super) fn patch_table(
    writer: &mut Writer<'_>,
    element: &mut Element,
    old: &Shape,
    columns: &[i64],
    rows: &[crate::model::TableRow],
) -> Result<()> {
    let Shape::Table {
        columns: old_columns,
        rows: old_rows,
        ..
    } = old
    else {
        return Ok(());
    };
    if old_columns.len() != columns.len()
        || old_rows.len() != rows.len()
        || old_rows
            .iter()
            .zip(rows)
            .any(|(a, b)| a.cells.len() != b.cells.len())
    {
        return Err(OfficeError::Model(
            "a table cannot change its number of rows or columns yet".into(),
        ));
    }
    let Some(table) = element
        .child_mut("graphic")
        .and_then(|g| g.child_mut("graphicData"))
        .and_then(|d| d.child_mut("tbl"))
    else {
        return Ok(());
    };
    set_grid(table, columns);
    let table_rows: Vec<&mut Element> = table
        .children
        .iter_mut()
        .filter_map(|n| match n {
            Node::Element(e) if e.local_name() == "tr" => Some(e),
            _ => None,
        })
        .collect();
    for ((row, new_row), old_row) in table_rows.into_iter().zip(rows).zip(old_rows) {
        row.set_attr("h", &new_row.height.to_string());
        let cells: Vec<&mut Element> = row
            .children
            .iter_mut()
            .filter_map(|n| match n {
                Node::Element(e) if e.local_name() == "tc" => Some(e),
                _ => None,
            })
            .collect();
        for ((cell, new_cell), old_cell) in
            cells.into_iter().zip(&new_row.cells).zip(&old_row.cells)
        {
            patch_cell(writer, cell, old_cell, new_cell);
        }
    }
    Ok(())
}

fn patch_cell(writer: &mut Writer<'_>, cell: &mut Element, old: &TableCell, new: &TableCell) {
    if old.text != new.text {
        let rels = &mut writer.rels;
        let mut links = |target: &str| rels.external_id(target, HYPERLINK_REL);
        let base = cell.child("txBody").cloned();
        let body = emit_body(
            "a:txBody",
            base.as_ref().map(|b| (b, &old.text)),
            &new.text,
            &mut links,
        );
        cell.remove_child("txBody");
        cell.children.insert(0, Node::Element(body));
    }
    if old.fill != new.fill
        && let Some(fill) = &new.fill
        && let Some(replacement) = fill_element(fill, writer.opaques, &writer.limits)
    {
        if cell.child("tcPr").is_none() {
            cell.push(Element::new("a:tcPr"));
        }
        if let Some(properties) = cell.child_mut("tcPr") {
            replace_fill(properties, replacement);
        }
    }
}

fn cell_xml(cell: &TableCell) -> String {
    let span = |key: &str, value: u32| {
        if value > 1 {
            format!(" {key}=\"{value}\"")
        } else {
            String::new()
        }
    };
    let merged = if cell.merged { " hMerge=\"1\"" } else { "" };
    format!(
        "<a:tc{}{}{merged}></a:tc>",
        span("gridSpan", cell.colspan),
        span("rowSpan", cell.rowspan)
    )
}

fn table_xml(frame: (u32, &str, &str), columns: &[i64], rows: &[TableRow]) -> String {
    let (number, name, descr) = frame;
    let grid: String = columns
        .iter()
        .map(|width| format!("<a:gridCol w=\"{width}\"/>"))
        .collect();
    let table_rows: String = rows
        .iter()
        .map(|row| {
            let cells: String = row.cells.iter().map(cell_xml).collect();
            format!("<a:tr h=\"{}\">{cells}</a:tr>", row.height)
        })
        .collect();
    format!(
        "<p:graphicFrame {NS}><p:nvGraphicFramePr><p:cNvPr id=\"{number}\" name=\"{name}\"{descr}/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp=\"1\"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/></p:xfrm><a:graphic><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/table\"><a:tbl><a:tblPr firstRow=\"1\" bandRow=\"1\"/><a:tblGrid>{grid}</a:tblGrid>{table_rows}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>"
    )
}

pub(super) fn build_table(
    writer: &mut Writer<'_>,
    frame: (u32, &str, &str),
    columns: &[i64],
    rows: &[TableRow],
) -> Result<Element> {
    let mut frame_element = writer.fragment(&table_xml(frame, columns, rows))?;
    let Some(table) = frame_element
        .child_mut("graphic")
        .and_then(|g| g.child_mut("graphicData"))
        .and_then(|d| d.child_mut("tbl"))
    else {
        return Ok(frame_element);
    };
    let table_rows = table.children.iter_mut().filter_map(|n| match n {
        Node::Element(e) if e.local_name() == "tr" => Some(e),
        _ => None,
    });
    for (row, model_row) in table_rows.zip(rows) {
        let cells = row.children.iter_mut().filter_map(|n| match n {
            Node::Element(e) if e.local_name() == "tc" => Some(e),
            _ => None,
        });
        for (cell, model_cell) in cells.zip(&model_row.cells) {
            fill_cell(writer, cell, model_cell);
        }
    }
    Ok(frame_element)
}

fn fill_cell(writer: &mut Writer<'_>, cell: &mut Element, model: &TableCell) {
    let rels = &mut writer.rels;
    let mut links = |target: &str| rels.external_id(target, HYPERLINK_REL);
    cell.push(emit_body("a:txBody", None, &model.text, &mut links));
    cell.push(Element::new("a:tcPr"));
    if let Some(fill) = &model.fill
        && let Some(replacement) = fill_element(fill, writer.opaques, &writer.limits)
        && let Some(properties) = cell.child_mut("tcPr")
    {
        replace_fill(properties, replacement);
    }
}
