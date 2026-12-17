#![expect(clippy::expect_used)]

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use acloud_office::{
    Limits, OfficeKind, OfficeModel, PresentationModel, Shape, SlideRun, blank_file, open, save,
};

const MARKER: &str = "QQEDITEDQQ";

fn soffice() -> Option<PathBuf> {
    [
        "/opt/homebrew/bin/soffice",
        "/usr/bin/soffice",
        "/usr/local/bin/soffice",
        "/Applications/LibreOffice.app/Contents/MacOS/soffice",
    ]
    .iter()
    .map(PathBuf::from)
    .find(|path| path.exists())
}

fn convert(program: &Path, profile: &Path, directory: &Path, files: &[PathBuf]) {
    let status = Command::new(program)
        .arg(format!(
            "-env:UserInstallation=file://{}",
            profile.display()
        ))
        .args(["--headless", "--convert-to", "fodp", "--outdir"])
        .arg(directory)
        .args(files)
        .status()
        .expect("run soffice");
    assert!(status.success());
}

fn words(path: &Path) -> String {
    let xml = fs::read_to_string(path).unwrap_or_default();
    let body = xml.split("<office:body>").nth(1).unwrap_or_default();
    let mut text = String::new();
    let mut inside = false;
    for character in body.chars() {
        match character {
            '<' => {
                inside = true;
                text.push(' ');
            }
            '>' => inside = false,
            other if !inside => text.push(other),
            _ => {}
        }
    }
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn append_marker(model: &mut PresentationModel) -> bool {
    for slide in &mut model.slides {
        for shape in &mut slide.shapes {
            if let Shape::Text { text, .. } = shape {
                for paragraph in &mut text.paragraphs {
                    for run in &mut paragraph.runs {
                        if let SlideRun::Text { text, .. } = run
                            && text.trim().len() > 2
                        {
                            text.push_str(MARKER);
                            return true;
                        }
                    }
                }
            }
        }
    }
    false
}

fn corpus() -> Vec<PathBuf> {
    let directory = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/pptx");
    let mut files: Vec<PathBuf> = fs::read_dir(directory)
        .expect("dir")
        .flatten()
        .map(|e| e.path())
        .collect();
    files.sort();
    files
}

#[test]
fn libreoffice_reads_every_edited_presentation_with_the_same_text_as_the_original() {
    let Some(program) = soffice() else { return };
    let work = tempfile::tempdir().expect("tempdir");
    let (before, after) = (work.path().join("before"), work.path().join("after"));
    fs::create_dir_all(&before).expect("dir");
    fs::create_dir_all(&after).expect("dir");
    let (mut originals, mut skipped) = (Vec::new(), Vec::new());
    for path in corpus() {
        let bytes = fs::read(&path).expect("read");
        let mut opened =
            open(OfficeKind::Presentation, bytes.clone(), &Limits::STANDARD).expect("open");
        let OfficeModel::Presentation(model) = &mut opened.model else {
            continue;
        };
        if !append_marker(model) {
            continue;
        }
        let saved = save(
            OfficeKind::Presentation,
            bytes.clone(),
            &opened.model,
            &Limits::STANDARD,
        )
        .expect("save");
        let name = path.file_name().expect("name");
        fs::write(before.join(name), &bytes).expect("write");
        fs::write(after.join(name), saved).expect("write");
        originals.push(before.join(name));
        skipped.push(after.join(name));
    }
    assert!(originals.len() > 8, "only {} decks", originals.len());
    let profile = work.path().join("profile");
    convert(&program, &profile, &before, &originals);
    convert(&program, &profile, &after, &skipped);
    let mut failures = Vec::new();
    for original in &originals {
        let name = original.with_extension("fodp");
        let name = name.file_name().expect("name");
        let (old, new) = (words(&before.join(name)), words(&after.join(name)));
        if new.is_empty() && !old.is_empty() {
            failures.push(format!(
                "{}: LibreOffice could not read the saved file",
                name.to_string_lossy()
            ));
        } else if !new.contains(MARKER)
            || new
                .replace(MARKER, "")
                .split_whitespace()
                .collect::<Vec<_>>()
                .join(" ")
                != old
        {
            failures.push(format!("{}: the text differs", name.to_string_lossy()));
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

#[test]
fn libreoffice_opens_the_blank_deck_and_a_deck_with_structure_changes() {
    let Some(program) = soffice() else { return };
    let work = tempfile::tempdir().expect("tempdir");
    let blank = blank_file(OfficeKind::Presentation).expect("blank");
    let opened = open(OfficeKind::Presentation, blank.clone(), &Limits::STANDARD).expect("open");
    let OfficeModel::Presentation(mut model) = opened.model else {
        panic!("kind")
    };
    assert_eq!(model.slides.len(), 1);
    assert!(model.layouts.len() >= 3);
    let mut second = model.slides[0].clone();
    second.id = "n_second".to_owned();
    second.layout_id = model.layouts[1].id.clone();
    second.shapes.clear();
    second.notes = serde_json::from_value(serde_json::json!({"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Notes QQNOTEQQ"}]}]})).expect("notes");
    let title: Shape = serde_json::from_value(serde_json::json!({
        "kind": "text", "id": "n_t", "name": "Title", "placeholder": {"type": "title", "idx": null},
        "preset": null, "fill": null, "line": null, "geometry": null,
        "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "QQSECONDQQ"}]}]}
    }))
    .expect("shape");
    second.shapes.push(title);
    model.slides.push(second);
    let saved = save(
        OfficeKind::Presentation,
        blank,
        &OfficeModel::Presentation(model),
        &Limits::STANDARD,
    )
    .expect("save");
    let file = work.path().join("made.pptx");
    fs::write(&file, saved).expect("write");
    convert(&program, &work.path().join("profile"), work.path(), &[file]);
    let text = words(&work.path().join("made.fodp"));
    assert!(text.contains("QQSECONDQQ"), "the new slide: {text}");
    assert!(text.contains("QQNOTEQQ"), "the created notes: {text}");
}

#[test]
fn libreoffice_opens_a_deck_with_editor_shapes_a_table_and_the_two_column_layout() {
    let Some(program) = soffice() else { return };
    let work = tempfile::tempdir().expect("tempdir");
    let blank = blank_file(OfficeKind::Presentation).expect("blank");
    let opened = open(OfficeKind::Presentation, blank.clone(), &Limits::STANDARD).expect("open");
    let OfficeModel::Presentation(mut model) = opened.model else {
        panic!("kind")
    };
    let two = model
        .layouts
        .iter()
        .find(|layout| layout.name == "Two Content")
        .expect("layout")
        .id
        .clone();
    let slide: acloud_office::Slide = serde_json::from_value(serde_json::json!({
        "id": "n_edit", "layoutId": two, "hidden": false, "hasTransition": false, "background": {"type": "solid", "color": "#FFF2CC"}, "notes": null,
        "shapes": [
            {"kind": "text", "id": "sh2", "name": "Title", "geometry": null, "placeholder": {"type": "title", "idx": null}, "preset": null, "fill": null, "line": null,
             "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "QQTWOQQ"}]}]}},
            {"kind": "text", "id": "sh3", "name": "Left", "geometry": null, "placeholder": {"type": "body", "idx": 1}, "preset": null, "fill": null, "line": null,
             "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "QQLEFTQQ"}]}]}},
            {"kind": "text", "id": "sh4", "name": "Oval", "geometry": {"x": 1000000, "y": 5000000, "cx": 2000000, "cy": 900000}, "placeholder": null, "preset": "ellipse",
             "fill": {"type": "solid", "color": "#ED7D31"}, "line": null, "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "QQOVALQQ"}]}]}},
            {"kind": "line", "id": "sh5", "name": "Arrow", "geometry": null, "start": {"x": 4000000, "y": 5000000}, "end": {"x": 6000000, "y": 5400000}, "line": {"color": "#000000", "width": 2.0}, "head": null, "tail": "triangle"},
            {"kind": "table", "id": "sh6", "name": "Table", "geometry": {"x": 7000000, "y": 4800000, "cx": 4000000, "cy": 600000}, "columns": [2000000, 2000000],
             "rows": [{"id": "r1", "height": 600000, "cells": [
                {"text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "QQCELLQQ"}]}]}, "colspan": 1, "rowspan": 1, "merged": false, "fill": null},
                {"text": {"paragraphs": [{"level": 0, "runs": []}]}, "colspan": 1, "rowspan": 1, "merged": false, "fill": null}]}]}
        ]
    }))
    .expect("slide");
    model.slides.push(slide);
    let saved = save(
        OfficeKind::Presentation,
        blank,
        &OfficeModel::Presentation(model),
        &Limits::STANDARD,
    )
    .expect("save");
    let file = work.path().join("editor.pptx");
    fs::write(&file, saved).expect("write");
    convert(&program, &work.path().join("profile"), work.path(), &[file]);
    let text = words(&work.path().join("editor.fodp"));
    for marker in ["QQTWOQQ", "QQLEFTQQ", "QQOVALQQ", "QQCELLQQ"] {
        assert!(text.contains(marker), "{marker} missing: {text}");
    }
}
