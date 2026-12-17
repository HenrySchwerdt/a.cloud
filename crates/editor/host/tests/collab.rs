use acloud_editor::{CommittedOp, DocumentEditor, Editor, EditorError};
use serde_json::{Value, json};

type Check = Result<(), EditorError>;

const FILE: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../office/tests/corpus/docx/blk-paras-and-tables.docx"
);

fn bytes() -> Result<Vec<u8>, EditorError> {
    std::fs::read(FILE).map_err(|e| EditorError::Open(e.to_string()))
}

fn replica(author: &str) -> Result<DocumentEditor, EditorError> {
    let mut editor = DocumentEditor::open("blk-paras-and-tables.docx", &bytes()?)?;
    editor.set_author(author);
    Ok(editor)
}

fn pos(path: &[u32], off: usize) -> Value {
    json!({"story": "body", "path": path, "off": off})
}

fn select(editor: &mut DocumentEditor, from: Value, to: Value) -> Check {
    editor.run("caret.set", json!({"pos": from}))?;
    editor.run("caret.set", json!({"pos": to, "extend": true}))?;
    Ok(())
}

fn authored(
    editor: &mut DocumentEditor,
    seq: i64,
    base: i64,
    author: &str,
    command: &str,
    params: Value,
) -> CommittedOp {
    CommittedOp {
        seq,
        base_seq: base,
        author: author.into(),
        command: command.into(),
        params: editor.anchored_params(params),
    }
}

fn converge(log: &[CommittedOp]) -> Result<(Vec<String>, Vec<u8>), EditorError> {
    let mut results = Vec::new();
    for name in ["replica-one", "replica-two"] {
        let mut editor = replica(name)?;
        for op in log {
            editor.apply_committed(op)?;
        }
        results.push((editor.outline(), editor.save("docx")?));
    }
    assert_eq!(results[0].0, results[1].0);
    assert_eq!(results[0].1, results[1].1, "replicas hold the same bytes");
    Ok(results.remove(0))
}

fn paragraph_one() -> Result<String, EditorError> {
    replica("x")?
        .outline()
        .get(1)
        .cloned()
        .ok_or(EditorError::Query("no paragraph".into()))
}

#[test]
fn two_inserts_at_the_same_offset_keep_commit_order() -> Check {
    let original = paragraph_one()?;
    let (mut a, mut b) = (replica("a")?, replica("b")?);
    a.run("caret.set", json!({"pos": pos(&[1], 5)}))?;
    b.run("caret.set", json!({"pos": pos(&[1], 5)}))?;
    let x = authored(&mut a, 1, 0, "a", "text.insert", json!({"text": "X"}));
    let y = authored(&mut b, 2, 0, "b", "text.insert", json!({"text": "Y"}));
    let (outline, _) = converge(&[x.clone(), y.clone()])?;
    assert_eq!(
        outline[1],
        format!("{}XY{}", &original[..5], &original[5..])
    );
    let y_first = CommittedOp { seq: 1, ..y };
    let x_second = CommittedOp { seq: 2, ..x };
    let (swapped, _) = converge(&[y_first, x_second])?;
    assert_eq!(
        swapped[1],
        format!("{}YX{}", &original[..5], &original[5..])
    );
    Ok(())
}

#[test]
fn a_range_delete_and_typing_inside_it_converge_in_both_orders() -> Check {
    let original = paragraph_one()?;
    let (mut a, mut b) = (replica("a")?, replica("b")?);
    select(&mut a, pos(&[1], 3), pos(&[1], 10))?;
    b.run("caret.set", json!({"pos": pos(&[1], 6)}))?;
    let delete = authored(&mut a, 1, 0, "a", "text.backspace", json!({}));
    let typed = authored(&mut b, 2, 0, "b", "text.insert", json!({"text": "Q"}));
    let (delete_first, _) = converge(&[delete.clone(), typed.clone()])?;
    assert_eq!(
        delete_first[1],
        format!("{}Q{}", &original[..3], &original[10..])
    );
    let (typed_first, _) = converge(&[
        CommittedOp { seq: 1, ..typed },
        CommittedOp { seq: 2, ..delete },
    ])?;
    assert_eq!(
        typed_first[1],
        format!("{}{}", &original[..3], &original[10..])
    );
    Ok(())
}

#[test]
fn a_row_insert_and_an_edit_in_a_cell_below_converge_and_the_edit_follows_its_row() -> Check {
    let (mut a, mut b) = (replica("a")?, replica("b")?);
    a.run("caret.set", json!({"pos": pos(&[0, 0, 0, 0], 0)}))?;
    b.run("caret.set", json!({"pos": pos(&[0, 1, 0, 0], 0)}))?;
    let row = authored(&mut a, 1, 0, "a", "table.insertRowBelow", json!({}));
    let typed = authored(&mut b, 2, 0, "b", "text.insert", json!({"text": "ZZ"}));
    for order in [
        [row.clone(), typed.clone()],
        [
            CommittedOp { seq: 1, ..typed },
            CommittedOp { seq: 2, ..row },
        ],
    ] {
        let mut checked = replica("check")?;
        for op in &order {
            checked.apply_committed(op)?;
        }
        assert_eq!(checked.outline()[0], "<table 3 rows>");
        let moved = checked.text_at(&[0, 2, 0, 0]).unwrap_or_default();
        assert!(
            moved.starts_with("ZZ"),
            "the edit follows its row: {moved:?}"
        );
        converge(&order)?;
    }
    Ok(())
}

#[test]
fn a_new_paragraph_before_an_edit_shifts_the_edit_with_its_paragraph() -> Check {
    let (mut a, mut b) = (replica("a")?, replica("b")?);
    a.run("caret.set", json!({"pos": pos(&[1], 4)}))?;
    b.run("caret.set", json!({"pos": pos(&[3], 2)}))?;
    let enter = authored(&mut a, 1, 0, "a", "text.newParagraph", json!({}));
    let typed = authored(&mut b, 2, 0, "b", "text.insert", json!({"text": "!!"}));
    let before = replica("x")?.outline();
    let (outline, _) = converge(&[enter, typed])?;
    assert_eq!(outline.len(), before.len() + 1);
    assert_eq!(
        outline[4],
        format!("{}!!{}", &before[3][..2], &before[3][2..])
    );
    Ok(())
}
