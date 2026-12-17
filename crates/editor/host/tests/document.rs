use acloud_editor::{Editor, EditorError, Kind, open};
use serde_json::json;

type Check = Result<(), EditorError>;

const CORPUS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../office/tests/corpus/docx"
);

fn corpus(name: &str) -> Result<Vec<u8>, EditorError> {
    std::fs::read(format!("{CORPUS}/{name}")).map_err(|e| EditorError::Open(format!("{name}: {e}")))
}

fn editor(name: &str) -> Result<Box<dyn Editor>, EditorError> {
    open(Kind::Document, name, &corpus(name)?)
}

const FIRST: &str = "blk-containing-table.docx";

fn words(e: &dyn Editor) -> u64 {
    e.state()["words"].as_u64().unwrap_or(0)
}

#[test]
fn opens_a_corpus_document_and_lists_commands() -> Check {
    let commands = editor(FIRST)?.commands();
    assert!(
        commands
            .iter()
            .any(|c| c.id == "format.bold" && c.replayable)
    );
    assert!(
        commands
            .iter()
            .any(|c| c.id == "caret.left" && c.local_only)
    );
    assert!(
        commands.iter().all(|c| !c.id.starts_with("file.")),
        "file commands are not offered to the browser"
    );
    Ok(())
}

#[test]
fn refuses_file_and_path_commands() -> Check {
    let mut e = editor(FIRST)?;
    assert!(matches!(
        e.run("file.save", json!({})),
        Err(EditorError::Refused(_))
    ));
    assert!(matches!(
        e.run("text.insert", json!({"path": "/etc/passwd"})),
        Err(EditorError::Refused(_))
    ));
    Ok(())
}

#[test]
fn typing_changes_the_revision_and_undo_restores_it() -> Check {
    let mut e = editor(FIRST)?;
    let before = words(&*e);
    let outcome = e.run("text.insert", json!({"text": "zebra quokka "}))?;
    assert!(outcome.changed && outcome.can_undo && outcome.dirty);
    assert_eq!(words(&*e), before + 2);
    let undone = e.undo()?;
    assert!(undone.changed && !undone.can_undo && undone.can_redo);
    assert_eq!(words(&*e), before);
    Ok(())
}

#[test]
fn view_reports_pages_caret_and_a_raster_tile() -> Check {
    let mut e = editor(FIRST)?;
    let view = e.view(&json!({}))?;
    assert!(view["pages"].as_array().is_some_and(|p| !p.is_empty()));
    assert!(view["caret"].is_object());
    let tile = e.tile(&json!({"page": 0, "x": 0, "y": 0, "w": 100, "h": 100, "scale": 1}))?;
    assert_eq!(tile.rgba.len(), (tile.width * tile.height * 4) as usize);
    assert!(tile.rgba.iter().any(|b| *b != 0));
    Ok(())
}

#[test]
fn the_same_commands_on_the_same_file_give_the_same_document() -> Check {
    let script = [
        ("text.insert", json!({"text": "Determinism "})),
        ("format.bold", json!({})),
        ("text.insert", json!({"text": "holds"})),
        ("caret.left", json!({"extend": true})),
        ("format.italic", json!({})),
    ];
    let mut texts = Vec::new();
    for _ in 0..2 {
        let mut e = editor(FIRST)?;
        for (id, params) in &script {
            e.run(id, params.clone())?;
        }
        let saved = e.save("docx")?;
        let mut reopened = open(Kind::Document, "again.docx", &saved)?;
        reopened.run("select.all", json!({}))?;
        texts.push(reopened.state()["selectedText"].clone());
    }
    assert_eq!(texts[0], texts[1]);
    assert!(
        texts[0]
            .as_str()
            .is_some_and(|t| t.contains("Determinism holds"))
    );
    Ok(())
}

#[test]
fn typing_joins_into_one_history_entry_which_the_rebaser_must_know() -> Check {
    let mut e = editor(FIRST)?;
    let depth = |e: &dyn Editor| e.state()["undoDepth"].as_u64().unwrap_or(0);
    let start = depth(&*e);
    for letter in ["a", "b", "c"] {
        e.run("text.insert", json!({"text": letter}))?;
    }
    assert_eq!(depth(&*e) - start, 1);
    Ok(())
}

#[test]
fn hostile_bytes_are_an_error_not_a_panic() {
    assert!(open(Kind::Document, "x.docx", b"PK\x03\x04 not a package").is_err());
    assert!(open(Kind::Document, "x.docx", &[]).is_err());
}
