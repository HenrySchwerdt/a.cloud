#![expect(clippy::expect_used, clippy::panic)]

use acloud_office::{Limits, OfficeKind, OfficeModel, PresentationModel, Shape, Slide, open, save};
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

fn editor_slide(layout: &str) -> Slide {
    serde_json::from_value(json!({
        "id": "n1abc", "layoutId": layout, "hidden": false, "hasTransition": false,
        "background": {"type": "solid", "color": "#FFF2CC"},
        "notes": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Say hello"}]}]},
        "shapes": [
            {"kind": "text", "id": "sh2", "name": "Title 1", "geometry": null, "placeholder": {"type": "title", "idx": null}, "preset": null, "fill": null, "line": null,
             "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Two columns", "bold": true}]}]}},
            {"kind": "text", "id": "sh3", "name": "Left", "geometry": null, "placeholder": {"type": "body", "idx": 1}, "preset": null, "fill": null, "line": null,
             "text": {"paragraphs": [{"level": 0, "bullet": {"kind": "char", "char": "•"}, "runs": [{"kind": "text", "text": "Left column", "italic": true, "size": 20.0, "color": "#C00000"}]}]}},
            {"kind": "text", "id": "sh4", "name": "Right", "geometry": null, "placeholder": {"type": "body", "idx": 2}, "preset": null, "fill": null, "line": null,
             "text": {"paragraphs": [{"level": 0, "align": "right", "runs": [{"kind": "text", "text": "Right column", "underline": true}]}]}},
            {"kind": "text", "id": "sh5", "name": "Rectangle", "geometry": {"x": 1000000, "y": 5000000, "cx": 2000000, "cy": 900000, "rotation": 15.0}, "placeholder": null, "preset": "rect",
             "fill": {"type": "solid", "color": "#4472C4"}, "line": {"color": "#2F528F", "width": 1.0},
             "text": {"anchor": "middle", "paragraphs": [{"level": 0, "align": "center", "runs": [{"kind": "text", "text": "Box"}]}]}},
            {"kind": "text", "id": "sh6", "name": "Ellipse", "geometry": {"x": 4000000, "y": 5000000, "cx": 2000000, "cy": 900000}, "placeholder": null, "preset": "ellipse",
             "fill": {"type": "solid", "color": "#ED7D31"}, "line": null, "text": {"paragraphs": [{"level": 0, "runs": []}]}},
            {"kind": "line", "id": "sh7", "name": "Arrow", "geometry": null, "start": {"x": 7000000, "y": 5200000}, "end": {"x": 9000000, "y": 5600000},
             "line": {"color": "#000000", "width": 2.0}, "head": null, "tail": "triangle"}
        ]
    }))
    .expect("slide")
}

fn two_column_layout(model: &PresentationModel) -> String {
    model
        .layouts
        .iter()
        .find(|layout| layout.name == "Two Content")
        .expect("two content layout")
        .id
        .clone()
}

#[test]
fn the_blank_deck_offers_a_two_column_layout_with_two_body_placeholders() {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let model = deck(&blank);
    let layout = model
        .layouts
        .iter()
        .find(|layout| layout.name == "Two Content")
        .expect("layout");
    assert_eq!(layout.placeholders.len(), 3);
    assert!(
        layout
            .placeholders
            .iter()
            .all(|box_| box_.geometry.is_some())
    );
}

#[test]
fn an_edited_deck_with_a_new_two_column_slide_shapes_background_and_notes_saves_and_reopens() {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let mut model = deck(&blank);
    let layout = two_column_layout(&model);
    model.slides.push(editor_slide(&layout));
    let saved = store(&blank, model);
    let reopened = deck(&saved);
    assert_eq!(reopened.slides.len(), 2);
    let slide = &reopened.slides[1];
    assert_eq!(slide.shapes.len(), 6);
    assert_eq!(
        slide.background,
        Some(acloud_office::Fill::Solid {
            color: "#FFF2CC".into(),
            theme: None
        })
    );
    assert!(slide.notes.is_some());
    let rotated = slide
        .shapes
        .iter()
        .find_map(|shape| match shape {
            Shape::Text { base, preset, .. } if preset.as_deref() == Some("rect") => {
                base.geometry.clone()
            }
            _ => None,
        })
        .expect("rect");
    assert_eq!(rotated.rotation, Some(15.0));
    assert!(
        slide.shapes.iter().any(
            |shape| matches!(shape, Shape::Line { tail: Some(tail), .. } if tail == "triangle")
        )
    );
    let again = store(&saved, reopened.clone());
    assert_eq!(deck(&again), reopened);
}

#[test]
fn reordering_duplicating_and_deleting_slides_survives_a_save() {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let mut model = deck(&blank);
    let layout = two_column_layout(&model);
    model.slides.push(editor_slide(&layout));
    let first = store(&blank, model);
    let mut model = deck(&first);
    let mut copy = model.slides[1].clone();
    copy.id = "n2copy".into();
    model.slides.insert(0, copy);
    model.slides.remove(2);
    let second = store(&first, model);
    let reopened = deck(&second);
    assert_eq!(reopened.slides.len(), 2);
    assert_eq!(reopened.slides[0].shapes.len(), 6);
    assert_eq!(reopened.slides[1].shapes.len(), 2);
}

fn picture_deck() -> Vec<u8> {
    let path =
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/pptx/shp-picture.pptx");
    std::fs::read(path).expect("corpus")
}

fn image_count(slide: &Slide) -> usize {
    slide
        .shapes
        .iter()
        .filter(|shape| matches!(shape, Shape::Image { .. }))
        .count()
}

#[test]
fn a_picture_moves_to_another_slide_and_keeps_its_image_part() {
    let original = picture_deck();
    let mut model = deck(&original);
    let source = model
        .slides
        .iter()
        .position(|slide| image_count(slide) > 0)
        .expect("picture slide");
    let mut spare = model.slides[source].clone();
    spare.id = "nspare".into();
    spare.notes = None;
    spare
        .shapes
        .retain(|shape| !matches!(shape, Shape::Image { .. }));
    model.slides.push(spare);
    let first = store(&original, model);

    let mut model = deck(&first);
    let target = model.slides.len() - 1;
    let at = model.slides[source]
        .shapes
        .iter()
        .position(|shape| matches!(shape, Shape::Image { .. }))
        .expect("image");
    let moved = model.slides[source].shapes.remove(at);
    let Shape::Image { src, .. } = &moved else {
        panic!("image")
    };
    let part = src.clone();
    model.slides[target].shapes.push(moved);
    let second = store(&first, model);

    let reopened = deck(&second);
    assert_eq!(image_count(&reopened.slides[target]), 1);
    let Some(Shape::Image { src, .. }) = reopened.slides[target]
        .shapes
        .iter()
        .find(|shape| matches!(shape, Shape::Image { .. }))
    else {
        panic!("image")
    };
    assert_eq!(src, &part);
}

#[test]
fn a_new_table_is_written_as_a_graphic_frame_and_reopens_with_its_cells() {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let mut model = deck(&blank);
    let table: Shape = serde_json::from_value(json!({
        "kind": "table", "id": "sh9", "name": "Table 9",
        "geometry": {"x": 914400, "y": 1500000, "cx": 6000000, "cy": 1200000},
        "columns": [3000000, 3000000],
        "rows": [
            {"id": "r1", "height": 600000, "cells": [
                {"text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Region", "bold": true}]}]}, "colspan": 1, "rowspan": 1, "merged": false, "fill": {"type": "solid", "color": "#D9E2F3"}},
                {"text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Revenue"}]}]}, "colspan": 1, "rowspan": 1, "merged": false, "fill": null}]},
            {"id": "r2", "height": 600000, "cells": [
                {"text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "North"}]}]}, "colspan": 1, "rowspan": 1, "merged": false, "fill": null},
                {"text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "12"}]}]}, "colspan": 1, "rowspan": 1, "merged": false, "fill": null}]}
        ]
    }))
    .expect("table");
    model.slides[0].shapes.push(table);
    let saved = store(&blank, model);
    let reopened = deck(&saved);
    let Some(Shape::Table {
        columns,
        rows,
        base,
        ..
    }) = reopened.slides[0]
        .shapes
        .iter()
        .find(|shape| matches!(shape, Shape::Table { .. }))
    else {
        panic!("table")
    };
    assert_eq!(columns, &vec![3_000_000, 3_000_000]);
    assert_eq!(rows.len(), 2);
    assert_eq!(base.geometry.as_ref().map(|g| g.x), Some(914_400));
    let text = serde_json::to_string(&rows[1].cells[1].text).expect("json");
    assert!(text.contains("\"12\""));
    assert!(rows[0].cells[0].fill.is_some());
}

#[test]
fn master_text_styles_and_layout_overrides_are_part_of_the_model() {
    let blank = acloud_office::blank_file(OfficeKind::Presentation).expect("blank");
    let model = deck(&blank);
    assert_eq!(model.theme.text_styles["title"][0].size, Some(44.0));
    assert_eq!(model.theme.text_styles["body"][0].size, Some(26.0));
    assert_eq!(model.theme.text_styles["body"][0].bullet, Some(true));
    let title_slide = model
        .layouts
        .iter()
        .find(|layout| layout.name == "Title Slide")
        .expect("layout");
    let title = title_slide
        .placeholders
        .iter()
        .find(|box_| box_.kind == "ctrTitle")
        .expect("title");
    assert_eq!(
        title.level.as_ref().and_then(|level| level.size),
        Some(60.0)
    );
    assert_eq!(
        title
            .level
            .as_ref()
            .and_then(|level| level.align.as_deref()),
        Some("center")
    );
}
