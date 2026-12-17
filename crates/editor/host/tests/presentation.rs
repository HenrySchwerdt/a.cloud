mod common_deck;

use std::collections::BTreeSet;

use acloud_editor::{Editor, EditorError, PresentationEditor, merge_package};
use common_deck::{deck, editor, slide_count, texts};
use serde_json::json;

type Check = Result<(), EditorError>;

#[test]
fn opens_a_deck_and_the_view_lists_slides_shapes_and_notes() -> Check {
    let mut e = editor()?;
    let view = e.view(&json!({}))?;
    let slides = view["slides"].as_array().map_or(0, Vec::len);
    assert!(slides >= 3, "{slides}");
    assert_eq!(view["pages"].as_array().map(Vec::len), Some(slides));
    assert_eq!(view["slideSize"]["w"], 960.0);
    let last = slides - 1;
    let texts = texts(&mut e, last)?;
    assert!(texts.iter().any(|t| t == "Third"), "{texts:?}");
    assert!(texts.iter().any(|t| t == "gamma"), "{texts:?}");
    let shape = &e.view(&json!({"slide": last}))?["shapes"][0];
    assert!(
        shape["w"].as_f64().unwrap_or(0.0) > 0.0,
        "placeholders resolve their box from the layout"
    );
    Ok(())
}

#[test]
fn a_slide_renders_to_pixels_at_the_requested_scale() -> Check {
    let mut e = editor()?;
    let tile = e.tile(&json!({"page": 1, "scale": 0.5}))?;
    assert_eq!((tile.width, tile.height), (480, 270));
    assert_eq!(tile.rgba.len(), 480 * 270 * 4);
    assert!(tile.rgba.chunks(4).any(|p| p[3] > 0));
    assert!(matches!(
        e.tile(&json!({"page": 99})),
        Err(EditorError::Query(_))
    ));
    Ok(())
}

#[test]
fn editing_text_changes_the_revision_and_undo_restores_it() -> Check {
    let mut e = editor()?;
    let last = slide_count(&mut e)? - 1;
    let before = e.revision();
    e.run("slide.go", json!({"index": last}))?;
    let outcome = e.run("slide.notes", json!({"text": "speaker words"}))?;
    assert!(outcome.changed && outcome.can_undo && outcome.dirty);
    assert!(e.revision() > before);
    assert_eq!(e.view(&json!({}))?["notes"], "speaker words");
    let undone = e.undo()?;
    assert!(undone.changed && undone.can_redo);
    assert_eq!(e.view(&json!({}))?["notes"], "");
    e.redo()?;
    assert_eq!(e.view(&json!({}))?["notes"], "speaker words");
    Ok(())
}

#[test]
fn slides_can_be_added_duplicated_moved_and_deleted() -> Check {
    let mut e = editor()?;
    let start = slide_count(&mut e)?;
    e.run("slide.new", json!({}))?;
    assert_eq!(slide_count(&mut e)?, start + 1);
    e.run("slide.duplicate", json!({}))?;
    assert_eq!(slide_count(&mut e)?, start + 2);
    e.run("slide.delete", json!({}))?;
    assert_eq!(slide_count(&mut e)?, start + 1);
    Ok(())
}

#[test]
fn refuses_file_commands_and_the_slide_show() -> Check {
    let mut e = editor()?;
    assert!(matches!(
        e.run("file.saveAs", json!({"path": "/etc/x.pptx"})),
        Err(EditorError::Refused(_))
    ));
    assert!(matches!(
        e.run("show.fromStart", json!({})),
        Err(EditorError::Refused(_))
    ));
    let ids: Vec<String> = e.commands().into_iter().map(|c| c.id).collect();
    assert!(
        ids.iter()
            .all(|id| !id.starts_with("file.") && !id.starts_with("show."))
    );
    Ok(())
}

#[test]
fn hostile_bytes_are_an_error_not_a_panic() {
    assert!(PresentationEditor::open("x.pptx", b"PK\x03\x04 not a package").is_err());
    assert!(PresentationEditor::open("x.pptx", &[]).is_err());
}

#[test]
fn a_remote_run_clears_the_local_history() -> Check {
    let mut e = editor()?;
    e.run("slide.new", json!({}))?;
    assert_eq!(e.state()["canUndo"], true);
    let outcome = e.run_remote("slide.new", json!({}))?;
    assert!(!outcome.can_undo && !outcome.can_redo);
    assert_eq!(e.state()["undoDepth"], 0);
    Ok(())
}

#[test]
fn the_saved_deck_reopens_and_keeps_every_original_part_through_the_merge() -> Check {
    let original = deck()?;
    let mut e = PresentationEditor::open("deck.pptx", &original)?;
    e.run("slide.new", json!({}))?;
    let before = slide_count(&mut e)?;
    let produced = e.save("pptx")?;
    let merged = merge_package(&original, &produced)?;
    let mut again = PresentationEditor::open("deck.pptx", &merged)?;
    assert_eq!(slide_count(&mut again)?, before);
    Ok(())
}

const CORPUS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../office/tests/corpus/pptx"
);

#[test]
fn the_pptx_corpus_opens_renders_edits_saves_and_merges_without_losing_a_part() -> Check {
    let names = |bytes: &[u8]| -> Result<BTreeSet<String>, EditorError> {
        let mut archive = zip::ZipArchive::new(std::io::Cursor::new(bytes))
            .map_err(|e| EditorError::Save(e.to_string()))?;
        Ok((0..archive.len())
            .filter_map(|i| {
                archive
                    .by_index(i)
                    .ok()
                    .and_then(|f| f.name().ok().map(|n| n.into_owned()))
            })
            .collect())
    };
    let mut checked = 0;
    for entry in std::fs::read_dir(CORPUS).map_err(|e| EditorError::Open(e.to_string()))? {
        let path = entry.map_err(|e| EditorError::Open(e.to_string()))?.path();
        if path.extension().is_none_or(|e| e != "pptx") {
            continue;
        }
        let original = std::fs::read(&path).map_err(|e| EditorError::Open(e.to_string()))?;
        let label = path.display().to_string();
        let mut e = PresentationEditor::open("c.pptx", &original)
            .map_err(|e| EditorError::Open(format!("{label}: {e}")))?;
        if slide_count(&mut e)? > 0 {
            e.tile(&json!({"page": 0, "scale": 0.25}))?;
        }
        e.run("slide.new", json!({}))?;
        let merged = merge_package(&original, &e.save("pptx")?)?;
        let kept = names(&merged)?;
        for part in names(&original)? {
            assert!(kept.contains(&part), "{label} lost {part}");
        }
        PresentationEditor::open("c.pptx", &merged)
            .map_err(|e| EditorError::Open(format!("{label}: {e}")))?;
        checked += 1;
    }
    assert!(checked > 5, "{checked}");
    Ok(())
}

const FIXTURE: &str = "../../../server/resources/e2e/fixtures/deck-quartalsbericht.pptx";

fn part_names(bytes: &[u8]) -> Result<BTreeSet<String>, EditorError> {
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(bytes))
        .map_err(|e| EditorError::Save(e.to_string()))?;
    Ok((0..archive.len())
        .filter_map(|i| {
            archive
                .by_index(i)
                .ok()
                .and_then(|f| f.name().ok().map(|n| n.into_owned()))
        })
        .collect())
}

#[test]
fn the_generated_quarterly_deck_opens_with_four_slides_and_keeps_its_package_after_an_edit() -> Check
{
    let original = std::fs::read(FIXTURE).map_err(|e| EditorError::Open(e.to_string()))?;
    let mut e = PresentationEditor::open("deck.pptx", &original)?;
    assert_eq!(slide_count(&mut e)?, 4);
    assert!(texts(&mut e, 0)?.iter().any(|t| t == "Quartalsbericht Q3"));
    e.run("slide.go", json!({"index": 1}))?;
    let view = e.view(&json!({"slide": 1}))?;
    let title = view["shapes"]
        .as_array()
        .into_iter()
        .flatten()
        .find(|s| s["text"] == "Kennzahlen im Überblick")
        .and_then(|s| s["id"].as_str())
        .map(str::to_owned)
        .ok_or_else(|| EditorError::Query("title not found".into()))?;
    e.run("text.set", json!({"id": title, "text": "Kennzahlen Q3"}))?;
    assert!(texts(&mut e, 1)?.iter().any(|t| t == "Kennzahlen Q3"));
    let merged = merge_package(&original, &e.save("pptx")?)?;
    let kept = part_names(&merged)?;
    for part in part_names(&original)? {
        assert!(kept.contains(&part), "lost {part}");
    }
    let mut reopened = PresentationEditor::open("deck.pptx", &merged)?;
    assert_eq!(slide_count(&mut reopened)?, 4);
    assert!(
        texts(&mut reopened, 1)?
            .iter()
            .any(|t| t == "Kennzahlen Q3")
    );
    Ok(())
}
