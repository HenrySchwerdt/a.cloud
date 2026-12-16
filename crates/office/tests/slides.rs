#![expect(clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::{Path, PathBuf};

use acloud_office::{
    Limits, OfficeKind, OfficeModel, Package, PresentationModel, Shape, Slide, SlideRun, open, save,
};

fn corpus() -> Vec<PathBuf> {
    let directory = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/pptx");
    let mut files: Vec<PathBuf> = fs::read_dir(directory)
        .expect("corpus")
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.extension().and_then(|e| e.to_str()) == Some("pptx"))
        .collect();
    files.sort();
    files
}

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

fn parts(bytes: &[u8]) -> Vec<(String, Vec<u8>)> {
    let mut package = Package::open(bytes.to_vec(), Limits::STANDARD).expect("package");
    let mut out = Vec::new();
    for name in package.names() {
        let body = package.read(&name).expect("part");
        out.push((name, body));
    }
    out.sort();
    out
}

fn changed_parts(before: &[u8], after: &[u8]) -> Vec<String> {
    let (a, b) = (parts(before), parts(after));
    let mut changed = Vec::new();
    for (name, body) in &b {
        if a.iter()
            .find(|(n, _)| n == name)
            .is_none_or(|(_, old)| old != body)
        {
            changed.push(name.clone());
        }
    }
    for (name, _) in &a {
        if !b.iter().any(|(n, _)| n == name) {
            changed.push(format!("-{name}"));
        }
    }
    changed
}

fn first_text_run(model: &mut PresentationModel) -> Option<&mut String> {
    for slide in &mut model.slides {
        for shape in &mut slide.shapes {
            if let Shape::Text { text, .. } = shape {
                for paragraph in &mut text.paragraphs {
                    for run in &mut paragraph.runs {
                        if let SlideRun::Text { text, .. } = run {
                            return Some(text);
                        }
                    }
                }
            }
        }
    }
    None
}

#[test]
fn editing_one_text_changes_only_that_slide_for_every_deck_of_the_corpus() {
    let mut edited = 0;
    for path in corpus() {
        let bytes = fs::read(&path).expect("read");
        let mut model = deck(&bytes);
        let Some(text) = first_text_run(&mut model) else {
            continue;
        };
        text.push_str(" edited ");
        let saved = store(&bytes, model);
        let changed = changed_parts(&bytes, &saved);
        assert!(
            changed.iter().all(|n| n.starts_with("ppt/slides/")),
            "{}: {changed:?}",
            path.display()
        );
        assert!(changed.len() <= 2, "{}: {changed:?}", path.display());
        let again = deck(&saved);
        let mut again = again;
        assert!(
            first_text_run(&mut again)
                .expect("text")
                .ends_with(" edited ")
        );
        edited += 1;
    }
    assert!(edited > 5, "only {edited} decks had text");
}

fn count(shapes: &[Shape], totals: &mut (u64, u64)) {
    for shape in shapes {
        match shape {
            Shape::Opaque { .. } => totals.1 += 1,
            Shape::Group { children, .. } => count(children, totals),
            _ => totals.0 += 1,
        }
        totals.0 += 0;
    }
}

#[test]
fn most_shapes_of_the_corpus_are_mapped_not_opaque() {
    let mut totals = (0, 0);
    for path in corpus() {
        let model = deck(&fs::read(path).expect("read"));
        for slide in &model.slides {
            count(&slide.shapes, &mut totals);
        }
    }
    let share = totals.0 as f64 / (totals.0 + totals.1) as f64;
    assert!(
        share > 0.8,
        "mapped {} of {}",
        totals.0,
        totals.0 + totals.1
    );
}

fn pick(bytes_name: &str) -> (Vec<u8>, PresentationModel) {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/corpus/pptx")
        .join(bytes_name);
    let bytes = fs::read(path).expect("read");
    let model = deck(&bytes);
    (bytes, model)
}

fn copy_of(slide: &Slide, id: &str) -> Slide {
    Slide {
        id: id.to_owned(),
        ..slide.clone()
    }
}

#[test]
fn slides_can_be_added_duplicated_reordered_and_deleted() {
    let (bytes, mut model) = pick("lo-deck.pptx");
    let original = model.slides.len();
    assert!(original >= 2, "the deck needs two slides");
    let first = model.slides[0].clone();
    model.slides.insert(1, copy_of(&first, "n_dup"));
    model.slides.swap(0, 2);
    let removed = model.slides.pop().expect("slide");
    let saved = store(&bytes, model.clone());
    let again = deck(&saved);
    assert_eq!(again.slides.len(), original);
    assert_eq!(
        again.slides[1].shapes.len(),
        first.shapes.len(),
        "the copy keeps its shapes"
    );
    let kept: Vec<_> = again.slides.iter().map(|s| s.id.clone()).collect();
    assert!(!kept.contains(&removed.id) || removed.id == first.id);
    let names: Vec<String> = parts(&saved).into_iter().map(|(n, _)| n).collect();
    assert!(names.iter().any(|n| n.starts_with("ppt/slides/slide")));
}

#[test]
fn another_layout_can_be_applied_to_a_slide() {
    let (bytes, mut model) = pick("lo-deck.pptx");
    let other = model
        .layouts
        .iter()
        .find(|l| l.id != model.slides[0].layout_id)
        .map(|l| l.id.clone());
    let Some(other) = other else { return };
    model.slides[0].layout_id = other.clone();
    let saved = store(&bytes, model);
    assert_eq!(deck(&saved).slides[0].layout_id, other);
}

fn plain(text: &str) -> acloud_office::TextBody {
    serde_json::from_value(serde_json::json!({
        "paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": text}]}]
    }))
    .expect("body")
}

fn body_text(body: &acloud_office::TextBody) -> String {
    body.paragraphs
        .iter()
        .flat_map(|p| &p.runs)
        .filter_map(|run| match run {
            SlideRun::Text { text, .. } => Some(text.as_str()),
            _ => None,
        })
        .collect()
}

#[test]
fn notes_can_be_created_on_a_slide_that_has_none_and_edited_after() {
    let (bytes, mut model) = pick("lo-deck.pptx");
    let index = model
        .slides
        .iter()
        .position(|s| s.notes.as_ref().is_none_or(|n| body_text(n).is_empty()))
        .expect("a slide without notes");
    model.slides[index].notes = Some(plain("Speaker notes "));
    let saved = store(&bytes, model);
    let names: Vec<String> = parts(&saved).into_iter().map(|(n, _)| n).collect();
    assert!(
        names
            .iter()
            .any(|n| n.starts_with("ppt/notesSlides/notesSlide"))
    );
    assert!(
        names
            .iter()
            .any(|n| n.starts_with("ppt/notesMasters/notesMaster"))
    );
    let mut again = deck(&saved);
    assert_eq!(
        body_text(again.slides[index].notes.as_ref().expect("notes")),
        "Speaker notes "
    );
    again.slides[index].notes = Some(plain("Changed notes"));
    let third = store(&saved, again);
    assert_eq!(
        body_text(deck(&third).slides[index].notes.as_ref().expect("notes")),
        "Changed notes"
    );
}

fn find_line(model: &mut PresentationModel) -> Option<&mut Shape> {
    model
        .slides
        .iter_mut()
        .flat_map(|s| s.shapes.iter_mut())
        .find(|shape| matches!(shape, Shape::Line { .. }))
}

#[test]
fn lines_have_start_end_and_arrow_heads_and_can_change() {
    let (bytes, mut model) = pick("shp-connector-props.pptx");
    let Some(Shape::Line {
        start,
        end,
        head,
        tail,
        ..
    }) = find_line(&mut model)
    else {
        panic!("no line in the connector deck");
    };
    let (old_start, old_end) = (*start, *end);
    end.x += 500_000;
    *head = Some("triangle".to_owned());
    *tail = Some("arrow".to_owned());
    let saved = store(&bytes, model);
    let mut again = deck(&saved);
    let Some(Shape::Line {
        start,
        end,
        head,
        tail,
        ..
    }) = find_line(&mut again)
    else {
        panic!("line lost");
    };
    assert_eq!(*start, old_start);
    assert_eq!(end.x, old_end.x + 500_000);
    assert_eq!(head.as_deref(), Some("triangle"));
    assert_eq!(tail.as_deref(), Some("arrow"));
}

#[test]
fn slides_tell_whether_they_have_a_transition() {
    let mut with = 0;
    for path in corpus() {
        let model = deck(&fs::read(path).expect("read"));
        with += model.slides.iter().filter(|s| s.has_transition).count();
    }
    assert!(
        with > 0 || cfg!(not(test)),
        "no corpus slide has a transition"
    );
}

#[test]
fn table_text_is_editable_and_shapes_can_move_and_be_added() {
    let (bytes, mut model) = pick("tbl-cell.pptx");
    let mut edited = false;
    for slide in &mut model.slides {
        for shape in &mut slide.shapes {
            if let Shape::Table { rows, .. } = shape {
                rows[0].cells[0].text = plain("Cell text");
                edited = true;
            }
        }
    }
    assert!(edited, "no table");
    let saved = store(&bytes, model);
    let again = deck(&saved);
    let found = again.slides.iter().flat_map(|s| &s.shapes).any(|shape| {
        matches!(shape, Shape::Table { rows, .. } if body_text(&rows[0].cells[0].text) == "Cell text")
    });
    assert!(found);
}

#[test]
fn a_new_text_box_and_a_moved_shape_survive_a_save() {
    let (bytes, mut model) = pick("lo-deck.pptx");
    let new_box: Shape = serde_json::from_value(serde_json::json!({
        "kind": "text", "id": "n_1", "name": "Box", "placeholder": null, "preset": "rect",
        "geometry": {"x": 100000, "y": 100000, "cx": 3000000, "cy": 800000},
        "fill": {"type": "solid", "color": "#FFCC00"}, "line": null,
        "text": {"paragraphs": [{"level": 0, "runs": [{"kind": "text", "text": "Hello & <welcome>"}]}]}
    }))
    .expect("shape");
    model.slides[0].shapes.push(new_box);
    let saved = store(&bytes, model);
    let again = deck(&saved);
    let last = again.slides[0].shapes.last().expect("shape");
    let Shape::Text {
        text, fill, base, ..
    } = last
    else {
        panic!("kind")
    };
    assert_eq!(body_text(text), "Hello & <welcome>");
    assert!(matches!(fill, Some(acloud_office::Fill::Solid { color, .. }) if color == "#FFCC00"));
    assert_eq!(base.geometry.as_ref().expect("geometry").cx, 3_000_000);
}
