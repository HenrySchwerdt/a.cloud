#![expect(clippy::expect_used, clippy::panic)]

use acloud_office::{
    Limits, OfficeKind, OfficeModel, Package, PresentationModel, Shape, SlideRun, TableCell,
    TableRow, open, save,
};
use serde_json::json;

fn deck(bytes: &[u8]) -> PresentationModel {
    match open(OfficeKind::Presentation, bytes.to_vec(), &Limits::STANDARD)
        .expect("open")
        .model
    {
        OfficeModel::Presentation(deck) => deck,
        _ => panic!("kind"),
    }
}

fn store(bytes: &[u8], model: PresentationModel) -> Vec<u8> {
    save(
        OfficeKind::Presentation,
        bytes.to_vec(),
        &OfficeModel::Presentation(model),
        &Limits::STANDARD,
    )
    .expect("save")
}

fn cell(text: &str, fill: Option<&str>) -> serde_json::Value {
    json!({
        "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": text}]}]},
        "colspan": 1, "rowspan": 1, "merged": false,
        "fill": fill.map(|color| json!({"type": "solid", "color": color}))
    })
}

fn blank_with_table() -> Vec<u8> {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let mut model = deck(&blank);
    let table: Shape = serde_json::from_value(json!({
        "kind": "table", "id": "sh9", "name": "Table 9",
        "geometry": {"x": 914400, "y": 1500000, "cx": 6000000, "cy": 1200000},
        "columns": [2000000, 2000000, 2000000],
        "rows": [
            {"id": "ra", "height": 400000, "cells": [cell("A1", Some("#4472C4")), cell("B1", Some("#4472C4")), cell("C1", Some("#4472C4"))]},
            {"id": "rb", "height": 400000, "cells": [cell("A2", None), cell("B2", None), cell("C2", None)]},
            {"id": "rc", "height": 400000, "cells": [cell("A3", None), cell("B3", None), cell("C3", None)]}
        ]
    }))
    .expect("table");
    model.slides[0].shapes.push(table);
    store(&blank, model)
}

fn texts(shape: &Shape) -> Vec<Vec<String>> {
    let Shape::Table { rows, .. } = shape else {
        panic!("table")
    };
    rows.iter()
        .map(|row| {
            row.cells
                .iter()
                .map(|cell| {
                    cell.text
                        .paragraphs
                        .iter()
                        .flat_map(|p| &p.runs)
                        .filter_map(|run| match run {
                            SlideRun::Text { text, .. } => Some(text.clone()),
                            _ => None,
                        })
                        .collect()
                })
                .collect()
        })
        .collect()
}

fn table_of(model: &PresentationModel) -> Shape {
    model.slides[0]
        .shapes
        .iter()
        .find(|shape| matches!(shape, Shape::Table { .. }))
        .cloned()
        .expect("table")
}

fn blank_cell(text: &str) -> TableCell {
    serde_json::from_value(cell(text, None)).expect("cell")
}

fn grid_columns(bytes: &[u8]) -> (usize, Vec<usize>) {
    let mut package = Package::open(bytes.to_vec(), Limits::STANDARD).expect("package");
    let slide = package.read_text("ppt/slides/slide1.xml").expect("slide");
    let grid = slide.matches("<a:gridCol ").count();
    let cells = slide
        .split("<a:tr ")
        .skip(1)
        .map(|row| row.matches("<a:tc>").count() + row.matches("<a:tc ").count())
        .collect();
    (grid, cells)
}

fn insert_step(first: &[u8]) -> Vec<u8> {
    let mut model = deck(first);
    let Shape::Table {
        base,
        columns,
        column_ids,
        rows,
    } = table_of(&model)
    else {
        panic!("table")
    };
    let mut ids = column_ids.clone().expect("ids");
    ids.insert(1, "ncol".into());
    let mut widths = columns.clone();
    widths.insert(1, 1_000_000);
    let mut rows = rows;
    for row in &mut rows {
        row.cells.insert(1, blank_cell("new"));
    }
    rows.insert(
        1,
        TableRow {
            id: "nrow".into(),
            height: 300_000,
            cells: vec![
                blank_cell("x"),
                blank_cell("y"),
                blank_cell("z"),
                blank_cell("w"),
            ],
        },
    );
    let edited = Shape::Table {
        base,
        columns: widths,
        column_ids: Some(ids),
        rows,
    };
    model.slides[0]
        .shapes
        .retain(|s| !matches!(s, Shape::Table { .. }));
    model.slides[0].shapes.push(edited);
    store(first, model)
}

fn check_inserted(second: &[u8]) -> Shape {
    let reopened = deck(second);
    let shape = table_of(&reopened);
    assert_eq!(
        texts(&shape),
        vec![
            vec!["A1", "new", "B1", "C1"],
            vec!["x", "y", "z", "w"],
            vec!["A2", "new", "B2", "C2"],
            vec!["A3", "new", "B3", "C3"],
        ]
    );
    let (grid, per_row) = grid_columns(second);
    assert_eq!(grid, 4);
    assert_eq!(per_row, vec![4, 4, 4, 4]);
    let Shape::Table { columns, rows, .. } = &shape else {
        panic!("table")
    };
    assert_eq!(columns, &vec![2_000_000, 1_000_000, 2_000_000, 2_000_000]);
    assert_eq!(rows[1].height, 300_000);
    assert!(
        matches!(&rows[0].cells[0].fill, Some(acloud_office::Fill::Solid { color, .. }) if color == "#4472C4")
    );
    assert!(rows[2].cells[0].fill.is_none());
    shape
}

fn delete_step(second: &[u8], shape: Shape) -> Vec<u8> {
    let mut model = deck(second);
    let Shape::Table {
        base,
        columns,
        column_ids,
        rows,
    } = shape
    else {
        panic!("table")
    };
    let mut ids = column_ids.expect("ids");
    let mut widths = columns;
    ids.remove(0);
    widths.remove(0);
    let mut rows = rows;
    rows.remove(0);
    for row in &mut rows {
        row.cells.remove(0);
    }
    model.slides[0]
        .shapes
        .retain(|s| !matches!(s, Shape::Table { .. }));
    model.slides[0].shapes.push(Shape::Table {
        base,
        columns: widths,
        column_ids: Some(ids),
        rows,
    });
    store(second, model)
}

#[test]
fn rows_and_columns_can_be_inserted_in_the_middle_and_deleted() {
    let first = blank_with_table();
    let second = insert_step(&first);
    let shape = check_inserted(&second);
    let third = delete_step(&second, shape);
    let shape = table_of(&deck(&third));
    assert_eq!(
        texts(&shape),
        vec![
            vec!["y", "z", "w"],
            vec!["new", "B2", "C2"],
            vec!["new", "B3", "C3"]
        ]
    );
    assert_eq!(grid_columns(&third), (3, vec![3, 3, 3]));
}

#[test]
fn a_picture_fill_resolves_its_image_and_survives_a_save() {
    let path =
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/pptx/shp-picture.pptx");
    let original = std::fs::read(path).expect("corpus");
    let mut package = Package::open(original, Limits::STANDARD).expect("package");
    let slide = package.read_text("ppt/slides/slide1.xml").expect("slide");
    let background = "<p:bg><p:bgPr><a:blipFill><a:blip r:embed=\"rId2\"/><a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg>";
    let at = slide.find("<p:spTree>").expect("tree");
    let patched = format!("{}{background}{}", &slide[..at], &slide[at..]);
    package
        .set("ppt/slides/slide1.xml", patched.into_bytes())
        .expect("set");
    let with_fill = package.write().expect("write");

    let model = deck(&with_fill);
    let Some(acloud_office::Fill::Opaque { src, label, .. }) = &model.slides[0].background else {
        panic!("background")
    };
    assert_eq!(label, "blipFill");
    assert_eq!(src.as_deref(), Some("media:ppt/media/image1.png"));

    let saved = store(&with_fill, model);
    let reopened = deck(&saved);
    let Some(acloud_office::Fill::Opaque { src, .. }) = &reopened.slides[0].background else {
        panic!("background")
    };
    assert_eq!(src.as_deref(), Some("media:ppt/media/image1.png"));
}

#[test]
fn a_shadow_is_written_read_back_and_removed() {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let mut model = deck(&blank);
    let shape: Shape = serde_json::from_value(json!({
        "kind": "text", "id": "sh9", "name": "Box",
        "geometry": {"x": 1000000, "y": 1000000, "cx": 2000000, "cy": 900000},
        "placeholder": null, "preset": "rect",
        "fill": {"type": "solid", "color": "#4472C4"}, "line": null, "shadow": true,
        "text": {"paragraphs": [{"level": 0, "runs": []}]}
    }))
    .expect("shape");
    model.slides[0].shapes.push(shape);
    let first = store(&blank, model);
    let mut reopened = deck(&first);
    let shadow_of = |model: &PresentationModel| {
        model.slides[0].shapes.iter().find_map(|s| match s {
            Shape::Text { base, shadow, .. } if base.name == "Box" => Some(*shadow),
            _ => None,
        })
    };
    assert_eq!(shadow_of(&reopened), Some(Some(true)));
    for shape in &mut reopened.slides[0].shapes {
        if let Shape::Text { shadow, base, .. } = shape
            && base.name == "Box"
        {
            *shadow = None;
        }
    }
    let second = store(&first, reopened);
    assert_eq!(shadow_of(&deck(&second)), Some(None));
}
