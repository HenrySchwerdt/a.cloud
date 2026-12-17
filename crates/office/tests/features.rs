#![expect(clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::Path;

use acloud_office::{Limits, OfficeKind, OfficeModel, Package, open, save};

fn first_cell_mut(node: &mut acloud_office::DocNode) -> Option<&mut acloud_office::DocNode> {
    if node.kind == "tableCell"
        && node
            .attrs
            .as_ref()
            .is_some_and(|a| a.contains_key("borders"))
    {
        return Some(node);
    }
    node.content.iter_mut().flatten().find_map(first_cell_mut)
}

fn first_table_mut(node: &mut acloud_office::DocNode) -> Option<&mut acloud_office::DocNode> {
    if node.kind == "table" {
        return Some(node);
    }
    node.content.iter_mut().flatten().find_map(first_table_mut)
}

fn reopen(bytes: Vec<u8>, model: &OfficeModel) -> acloud_office::DocumentModel {
    let saved = save(OfficeKind::Document, bytes, model, &Limits::STANDARD).expect("save");
    match open(OfficeKind::Document, saved, &Limits::STANDARD)
        .expect("reopen")
        .model
    {
        OfficeModel::Document(document) => *document,
        _ => panic!("kind"),
    }
}

#[test]
fn table_and_cell_borders_are_mapped_and_edits_change_only_the_borders() {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/lo-report.docx");
    let bytes = fs::read(path).expect("read");
    let mut opened = open(OfficeKind::Document, bytes.clone(), &Limits::STANDARD).expect("open");
    let OfficeModel::Document(document) = &mut opened.model else {
        panic!("kind")
    };
    let cell = first_cell_mut(&mut document.doc).expect("a cell with borders");
    let attrs = cell.attrs.as_mut().expect("attrs");
    let borders = attrs.get_mut("borders").expect("borders");
    assert!(borders["top"]["width"].as_f64().expect("width") > 0.0);
    let untouched = borders["bottom"].clone();
    borders["top"] = serde_json::json!({"style": "double", "width": 2.0, "color": "#FF0000"});
    borders.as_object_mut().expect("object").remove("left");
    let cell_id = attrs["id"].clone();
    let table = first_table_mut(&mut document.doc).expect("a table");
    table.attrs.as_mut().expect("attrs").insert(
        "borders".into(),
        serde_json::json!({"insideH": {"style": "dashed", "width": 1.0, "color": "auto"}}),
    );
    let again = reopen(bytes, &opened.model);
    fn find<'a>(
        node: &'a acloud_office::DocNode,
        id: &serde_json::Value,
    ) -> Option<&'a acloud_office::DocNode> {
        if node.attrs.as_ref().is_some_and(|a| a.get("id") == Some(id)) {
            return Some(node);
        }
        node.content.iter().flatten().find_map(|c| find(c, id))
    }
    let cell = find(&again.doc, &cell_id).expect("the cell");
    let borders = &cell.attrs.as_ref().expect("attrs")["borders"];
    assert_eq!(
        borders["top"],
        serde_json::json!({"style": "double", "width": 2.0, "color": "#FF0000"})
    );
    assert!(borders.get("left").is_none(), "the removed side is gone");
    assert_eq!(
        borders["bottom"], untouched,
        "the other sides are untouched"
    );
    let table = first_table_mut(&mut again.doc.clone())
        .expect("table")
        .attrs
        .clone()
        .expect("attrs");
    assert_eq!(table["borders"]["insideH"]["style"], "dashed");
}

fn list_paragraph(id: &str, start: i64, text: &str) -> acloud_office::DocNode {
    serde_json::from_value(serde_json::json!({
        "type": "paragraph",
        "attrs": {"id": id, "list": {"numId": null, "level": 0, "kind": "ordered", "format": "decimal", "text": "%1.", "start": start}},
        "content": [{"type": "text", "text": text}]
    }))
    .expect("node")
}

#[test]
fn new_lists_keep_their_start_value_and_separate_lists_stay_separate() {
    let bytes =
        fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/doc-default.docx"))
            .expect("read");
    let mut opened = open(OfficeKind::Document, bytes.clone(), &Limits::STANDARD).expect("open");
    let OfficeModel::Document(document) = &mut opened.model else {
        panic!("kind")
    };
    let blocks = document.doc.content.as_mut().expect("blocks");
    blocks.push(list_paragraph("n_1", 5, "five"));
    blocks.push(list_paragraph("n_2", 5, "six"));
    blocks.push(list_paragraph("n_3", 1, "one again"));
    let again = reopen(bytes, &opened.model);
    let lists: Vec<_> = again
        .doc
        .content
        .iter()
        .flatten()
        .filter_map(|n| n.attrs.as_ref()?.get("list").cloned())
        .collect();
    assert_eq!(lists.len(), 3);
    assert_eq!(lists[0]["start"], 5);
    assert_eq!(
        lists[0]["numId"], lists[1]["numId"],
        "consecutive items form one list"
    );
    assert_ne!(
        lists[1]["numId"], lists[2]["numId"],
        "a different start is a different list"
    );
    assert_eq!(lists[2]["start"], 1);
}

fn first_image_mut(node: &mut acloud_office::DocNode) -> Option<&mut acloud_office::DocNode> {
    if node.kind == "image" {
        return Some(node);
    }
    node.content.iter_mut().flatten().find_map(first_image_mut)
}

fn set_image(document: &mut acloud_office::DocumentModel, key: &str, value: serde_json::Value) {
    let image = first_image_mut(&mut document.doc).expect("an image");
    image
        .attrs
        .as_mut()
        .expect("attrs")
        .insert(key.into(), value);
}

fn image_attr(document: &mut acloud_office::DocumentModel, key: &str) -> serde_json::Value {
    let image = first_image_mut(&mut document.doc).expect("an image");
    image.attrs.as_ref().expect("attrs")[key].clone()
}

fn document_of(bytes: Vec<u8>) -> acloud_office::DocumentModel {
    match open(OfficeKind::Document, bytes, &Limits::STANDARD)
        .expect("open")
        .model
    {
        OfficeModel::Document(document) => *document,
        _ => panic!("kind"),
    }
}

fn save_document(bytes: &[u8], document: acloud_office::DocumentModel) -> Vec<u8> {
    let model = OfficeModel::Document(Box::new(document));
    save(
        OfficeKind::Document,
        bytes.to_vec(),
        &model,
        &Limits::STANDARD,
    )
    .expect("save")
}

#[test]
fn images_report_their_wrapping_and_can_be_floated_and_put_back_inline() {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/having-images.docx");
    let bytes = fs::read(path).expect("read");
    let mut document = document_of(bytes.clone());
    assert_eq!(image_attr(&mut document, "wrap"), "inline");
    set_image(&mut document, "wrap", serde_json::json!("left"));
    let margin = serde_json::json!({"top": 2.0, "right": 9.0, "bottom": 2.0, "left": 0.0});
    set_image(&mut document, "margin", margin);
    let mut floated = document_of(save_document(&bytes, document));
    assert_eq!(image_attr(&mut floated, "wrap"), "left");
    assert_eq!(image_attr(&mut floated, "margin")["right"], 9.0);
    set_image(&mut floated, "wrap", serde_json::json!("break"));
    let saved = save_document(&bytes, floated);
    let mut again = document_of(saved.clone());
    assert_eq!(image_attr(&mut again, "wrap"), "break");
    set_image(&mut again, "wrap", serde_json::json!("inline"));
    let mut back = document_of(save_document(&saved, again));
    assert_eq!(image_attr(&mut back, "wrap"), "inline");
}

fn header_model(
    id: &str,
    kind: &str,
    variant: &str,
    text: &str,
    with_page: bool,
) -> acloud_office::HeaderFooter {
    let mut content = vec![serde_json::json!({"type": "text", "text": text})];
    if with_page {
        content.push(serde_json::json!({"type": "field", "attrs": {"field": "PAGE", "text": "1"}}));
    }
    let paragraph = serde_json::json!({"type": "paragraph", "attrs": {"id": format!("{id}.b0")}, "content": content});
    serde_json::from_value(serde_json::json!({
        "id": id, "kind": kind, "variant": variant,
        "doc": {"type": "doc", "content": [paragraph]}
    }))
    .expect("header")
}

fn plain_text(text: &str) -> acloud_office::DocNode {
    serde_json::from_value(serde_json::json!({"type": "text", "text": text})).expect("node")
}

#[test]
fn headers_and_footers_can_be_created_with_page_numbers_edited_and_removed() {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/doc-default.docx");
    let bytes = fs::read(path).expect("read");
    let mut document = document_of(bytes.clone());
    assert!(document.headers.is_empty());
    document
        .headers
        .push(header_model("n_h", "header", "default", "Top text ", false));
    document
        .headers
        .push(header_model("n_f", "footer", "default", "Page ", true));
    document
        .headers
        .push(header_model("n_first", "header", "first", "Cover", false));
    let saved = save_document(&bytes, document);
    let mut package = Package::open(saved.clone(), Limits::STANDARD).expect("package");
    assert!(
        package
            .read_text("word/document.xml")
            .expect("xml")
            .contains("<w:titlePg/>")
    );
    let again = document_of(saved.clone());
    assert_eq!(again.headers.len(), 3);
    let footer = again
        .headers
        .iter()
        .find(|h| h.kind == "footer")
        .expect("footer");
    let inlines = footer.doc.content.as_ref().expect("blocks")[0]
        .content
        .as_ref()
        .expect("inlines");
    assert_eq!(
        inlines[0].text.as_deref(),
        Some("Page "),
        "the trailing space survives"
    );
    assert_eq!(inlines[1].kind, "field");
    assert_eq!(inlines[1].attrs.as_ref().expect("attrs")["field"], "PAGE");

    let mut edited = again.clone();
    edited.headers.retain(|h| h.variant != "first");
    edited.headers[0].doc.content.as_mut().expect("blocks")[0].content =
        Some(vec![plain_text("Changed")]);
    let after = document_of(save_document(&saved, edited));
    assert_eq!(after.headers.len(), 2);
    assert!(
        after
            .headers
            .iter()
            .any(|h| format!("{:?}", h.doc).contains("Changed"))
    );
}

fn strip(node: &mut acloud_office::DocNode) {
    if let Some(attrs) = node.attrs.as_mut() {
        attrs.retain(|key, _| key == "id");
    }
    for mark in node.marks.iter_mut().flatten() {
        mark.attrs = None;
    }
    node.content.iter_mut().flatten().for_each(strip);
}

fn corpus_docx() -> Vec<std::path::PathBuf> {
    let directory = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx");
    let mut files: Vec<_> = fs::read_dir(directory)
        .expect("corpus")
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().and_then(|e| e.to_str()) == Some("docx"))
        .collect();
    files.sort();
    files
}

#[test]
fn attributes_missing_from_the_saved_model_mean_unchanged_for_every_corpus_document() {
    for path in corpus_docx() {
        let bytes = fs::read(&path).expect("read");
        let mut document = document_of(bytes.clone());
        strip(&mut document.doc);
        for header in &mut document.headers {
            strip(&mut header.doc);
        }
        let saved = save_document(&bytes, document);
        let mut before = Package::open(bytes, Limits::STANDARD).expect("package");
        let mut after = Package::open(saved, Limits::STANDARD).expect("package");
        for name in before.names() {
            assert_eq!(
                before.read(&name).expect("part"),
                after.read(&name).expect("part"),
                "{}: {name} changed when the editor sent no attributes",
                path.display()
            );
        }
    }
}

#[test]
fn an_explicit_null_removes_an_attribute() {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/lo-report.docx");
    let bytes = fs::read(path).expect("read");
    let mut document = document_of(bytes.clone());
    let cell = first_cell_mut(&mut document.doc).expect("a cell with borders");
    cell.attrs
        .as_mut()
        .expect("attrs")
        .insert("borders".into(), serde_json::Value::Null);
    let id = cell.attrs.as_ref().expect("attrs")["id"].clone();
    let again = document_of(save_document(&bytes, document));
    fn find<'a>(
        node: &'a acloud_office::DocNode,
        id: &serde_json::Value,
    ) -> Option<&'a acloud_office::DocNode> {
        if node.attrs.as_ref().is_some_and(|a| a.get("id") == Some(id)) {
            return Some(node);
        }
        node.content.iter().flatten().find_map(|c| find(c, id))
    }
    let cell = find(&again.doc, &id).expect("cell");
    assert!(
        cell.attrs
            .as_ref()
            .is_none_or(|a| !a.contains_key("borders"))
    );
}

#[test]
fn a_page_break_block_is_saved_as_a_page_break_paragraph_and_read_back_as_one() {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/docx/doc-default.docx");
    let bytes = fs::read(path).expect("read");
    let mut document = document_of(bytes.clone());
    let blocks = document.doc.content.as_mut().expect("blocks");
    let at = blocks.len();
    blocks.insert(
        at,
        serde_json::from_value(
            serde_json::json!({"type": "pageBreak", "attrs": {"id": "n_break"}}),
        )
        .expect("node"),
    );
    let saved = save_document(&bytes, document);
    let mut package = Package::open(saved.clone(), Limits::STANDARD).expect("package");
    assert!(
        package
            .read_text("word/document.xml")
            .expect("xml")
            .contains("<w:br w:type=\"page\"/>")
    );
    let again = document_of(saved);
    let kinds: Vec<&str> = again
        .doc
        .content
        .as_ref()
        .expect("blocks")
        .iter()
        .map(|b| b.kind.as_str())
        .collect();
    assert!(kinds.contains(&"pageBreak"), "{kinds:?}");
}
