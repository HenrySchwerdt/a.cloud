#![expect(clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::Path;

use acloud_office::{
    DocComment, DocNode, DocumentModel, Limits, OfficeKind, OfficeModel, Package, open, save,
};
use serde_json::json;

fn document_of(bytes: Vec<u8>) -> DocumentModel {
    match open(OfficeKind::Document, bytes, &Limits::STANDARD)
        .expect("open")
        .model
    {
        OfficeModel::Document(document) => *document,
        _ => panic!("kind"),
    }
}

fn save_document(bytes: &[u8], document: DocumentModel) -> Vec<u8> {
    let model = OfficeModel::Document(Box::new(document));
    save(
        OfficeKind::Document,
        bytes.to_vec(),
        &model,
        &Limits::STANDARD,
    )
    .expect("save")
}

fn node(value: serde_json::Value) -> DocNode {
    serde_json::from_value(value).expect("node")
}

fn comment(id: &str, author: &str, text: &str, parent: Option<&str>, resolved: bool) -> DocComment {
    DocComment {
        id: id.into(),
        author: author.into(),
        date: Some("2026-12-16T10:00:00Z".into()),
        doc: node(
            json!({"type": "doc", "content": [{"type": "paragraph", "attrs": {"id": format!("c{id}.b0")}, "content": [{"type": "text", "text": text}]}]}),
        ),
        parent: parent.map(str::to_owned),
        resolved,
        para_id: None,
    }
}

fn anchored(model: &mut DocumentModel, id: &str) {
    let paragraph = model
        .doc
        .content
        .as_mut()
        .expect("blocks")
        .iter_mut()
        .find(|b| b.kind == "paragraph")
        .expect("paragraph");
    let inlines = paragraph.content.get_or_insert_with(Vec::new);
    let start = node(json!({"type": "commentAnchor", "attrs": {"commentId": id, "edge": "start"}}));
    let end = node(json!({"type": "commentAnchor", "attrs": {"commentId": id, "edge": "end"}}));
    inlines.insert(0, start);
    inlines.push(end);
}

fn assert_parts(saved: &[u8]) {
    let mut package = Package::open(saved.to_vec(), Limits::STANDARD).expect("package");
    let comments = package
        .read_text("word/comments.xml")
        .expect("comments part");
    assert!(comments.contains("w:author=\"Ada Admin\""));
    assert!(comments.contains("Please check this"));
    let extended = package
        .read_text("word/commentsExtended.xml")
        .expect("extended part");
    assert!(extended.contains("w15:paraIdParent"));
    assert!(extended.contains("w15:done=\"1\""));
    let body = package.read_text("word/document.xml").expect("body");
    assert!(body.contains("<w:commentRangeStart w:id=\"7\"/>"));
    assert!(body.contains("<w:commentReference w:id=\"7\"/>"));
}

#[test]
fn comments_replies_and_resolution_are_saved_in_the_comments_parts_and_read_back() {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/doc-default.docx");
    let bytes = fs::read(path).expect("read");
    let mut model = document_of(bytes.clone());
    assert!(model.comments.is_empty());
    anchored(&mut model, "7");
    model
        .comments
        .push(comment("7", "Ada Admin", "Please check this", None, false));
    model
        .comments
        .push(comment("8", "Bob", "Done", Some("7"), true));
    let saved = save_document(&bytes, model);
    assert_parts(&saved);
    let again = document_of(saved.clone());
    assert_eq!(again.comments.len(), 2);
    let reply = again.comments.iter().find(|c| c.id == "8").expect("reply");
    assert_eq!(reply.parent.as_deref(), Some("7"));
    assert!(reply.resolved);
    assert_eq!(reply.author, "Bob");
    let root = again.comments.iter().find(|c| c.id == "7").expect("root");
    assert!(root.parent.is_none());
    assert!(!root.resolved);

    let mut resolved = again.clone();
    resolved.comments.iter_mut().for_each(|c| c.resolved = true);
    resolved.comments.retain(|c| c.id != "8");
    let after = document_of(save_document(&saved, resolved));
    assert_eq!(after.comments.len(), 1);
    assert!(after.comments[0].resolved);
}

#[test]
fn existing_comments_stay_byte_for_byte_and_can_be_replied_to() {
    let path =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/comments-rich-para.docx");
    let bytes = fs::read(path).expect("read");
    let model = document_of(bytes.clone());
    assert!(!model.comments.is_empty());
    let first = model.comments[0].id.clone();
    let untouched = save_document(&bytes, model.clone());
    let mut before = Package::open(bytes.clone(), Limits::STANDARD).expect("package");
    let mut after = Package::open(untouched, Limits::STANDARD).expect("package");
    assert_eq!(
        before.read_text("word/comments.xml").expect("a"),
        after.read_text("word/comments.xml").expect("b")
    );
    let mut replied = model.clone();
    replied
        .comments
        .push(comment("901", "Ada Admin", "Reply", Some(&first), false));
    let saved = save_document(&bytes, replied);
    let again = document_of(saved);
    assert_eq!(again.comments.len(), model.comments.len() + 1);
    let reply = again
        .comments
        .iter()
        .find(|c| c.id == "901")
        .expect("reply");
    assert_eq!(reply.parent.as_deref(), Some(first.as_str()));
}

#[test]
fn comment_anchors_of_a_file_report_their_comment_id() {
    let path =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/comments-rich-para.docx");
    let model = document_of(fs::read(path).expect("read"));
    let text = serde_json::to_string(&model.doc).expect("json");
    assert!(text.contains("\"commentId\""));
}
