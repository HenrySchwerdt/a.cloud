use std::collections::BTreeMap;

use crate::docx_ids::document_ids;
use crate::model::{OfficeModel, PresentationModel, Shape, SpreadsheetModel};

pub type IdMap = BTreeMap<String, String>;

fn pair(left: &[String], right: &[String], map: &mut IdMap) -> bool {
    if left.len() != right.len() {
        return false;
    }
    for (a, b) in left.iter().zip(right) {
        if a != b {
            map.insert(a.clone(), b.clone());
        }
    }
    true
}

fn sheets(client: &SpreadsheetModel, saved: &SpreadsheetModel, map: &mut IdMap) -> bool {
    if client.sheets.len() != saved.sheets.len() {
        return false;
    }
    for (a, b) in client.sheets.iter().zip(&saved.sheets) {
        let ok = pair(
            std::slice::from_ref(&a.id),
            std::slice::from_ref(&b.id),
            map,
        ) && pair(&a.row_ids, &b.row_ids, map)
            && pair(&a.col_ids, &b.col_ids, map);
        if !ok {
            return false;
        }
    }
    true
}

fn shape_ids(shapes: &[Shape], out: &mut Vec<String>) {
    for shape in shapes {
        match shape {
            Shape::Text { base, .. }
            | Shape::Image { base, .. }
            | Shape::Line { base, .. }
            | Shape::Opaque { base, .. } => out.push(base.id.clone()),
            Shape::Table {
                base,
                rows,
                column_ids,
                ..
            } => {
                out.push(base.id.clone());
                out.extend(column_ids.iter().flatten().cloned());
                out.extend(rows.iter().map(|row| row.id.clone()));
            }
            Shape::Group { base, children } => {
                out.push(base.id.clone());
                shape_ids(children, out);
            }
        }
    }
}

fn deck_ids(deck: &PresentationModel) -> Vec<String> {
    let mut out = Vec::new();
    for slide in &deck.slides {
        out.push(slide.id.clone());
        shape_ids(&slide.shapes, &mut out);
    }
    out
}

pub fn align_ids(client: &OfficeModel, saved: &OfficeModel) -> Option<IdMap> {
    let mut map = IdMap::new();
    let aligned = match (client, saved) {
        (OfficeModel::Document(a), OfficeModel::Document(b)) => {
            let (left, right) = (document_ids(&a.doc), document_ids(&b.doc));
            left.iter().zip(&right).all(|(x, y)| x.0 == y.0)
                && pair(
                    &left.iter().map(|x| x.1.clone()).collect::<Vec<_>>(),
                    &right.iter().map(|x| x.1.clone()).collect::<Vec<_>>(),
                    &mut map,
                )
        }
        (OfficeModel::Spreadsheet(a), OfficeModel::Spreadsheet(b)) => sheets(a, b, &mut map),
        (OfficeModel::Presentation(a), OfficeModel::Presentation(b)) => {
            pair(&deck_ids(a), &deck_ids(b), &mut map)
        }
        _ => false,
    };
    aligned.then_some(map)
}
