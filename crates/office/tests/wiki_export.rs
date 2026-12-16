use acloud_office::{document_pdf, plain_document};
use serde_json::{Value, json};

fn model() -> Value {
    json!({
        "kind": "document",
        "doc": {"type": "doc", "content": [
            {"type": "heading", "attrs": {"level": 2}, "content": [{"type": "text", "text": "Plan"}]},
            {"type": "panel", "attrs": {"kind": "info"}, "content": [
                {"type": "paragraph", "content": [{"type": "text", "text": "Inside a panel "}, {"type": "status", "attrs": {"text": "done", "color": "green"}}]}
            ]},
            {"type": "toc", "attrs": {"items": []}},
            {"type": "codeBlock", "content": [{"type": "text", "text": "let a = 1;\nlet b = 2;"}]},
            {"type": "table", "content": [{"type": "tableRow", "content": [
                {"type": "tableHeader", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "A"}]}]}
            ]}]}
        ]},
        "styles": [], "headers": [], "comments": [], "media": []
    })
}

fn kinds(node: &Value, out: &mut Vec<String>) {
    if let Some(kind) = node.get("type").and_then(Value::as_str) {
        out.push(kind.to_owned());
    }
    for child in node
        .get("content")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        kinds(child, out);
    }
}

#[test]
fn plain_documents_hold_only_blocks_the_docx_writer_knows() {
    let plain = plain_document(&model(), "Title");
    let mut found = Vec::new();
    kinds(&plain["doc"], &mut found);
    for kind in &found {
        assert!(
            [
                "doc",
                "paragraph",
                "heading",
                "table",
                "tableRow",
                "tableCell",
                "text"
            ]
            .contains(&kind.as_str()),
            "unexpected {kind}"
        );
    }
    assert_eq!(plain["doc"]["content"][0]["content"][0]["text"], "Title");
    assert!(plain.to_string().contains("[DONE]"));
    assert!(!plain.to_string().contains("toc"));
}

#[test]
fn the_pdf_is_a_well_formed_file_with_the_text_in_it() {
    let bytes = document_pdf(&model(), "Title \u{201c}quoted\u{201d} \u{4e2d}");
    assert!(bytes.starts_with(b"%PDF-1.4"));
    assert!(bytes.ends_with(b"%%EOF\n"));
    let text = String::from_utf8_lossy(&bytes);
    assert!(text.contains("/Count 1"));
    let hex: String = "Plan".bytes().map(|b| format!("{b:02x}")).collect();
    assert!(text.contains(&hex));
    let start: usize = text
        .rsplit("startxref\n")
        .next()
        .and_then(|rest| rest.lines().next())
        .and_then(|line| line.parse().ok())
        .expect("startxref");
    assert!(bytes[start..].starts_with(b"xref"));
}

#[test]
fn long_documents_break_into_pages_and_stay_capped() {
    let paragraphs: Vec<Value> = (0..4000)
        .map(|n| json!({"type": "paragraph", "content": [{"type": "text", "text": format!("line {n} with some words to fill the line")}]}))
        .collect();
    let doc = json!({"doc": {"type": "doc", "content": paragraphs}});
    let text = String::from_utf8_lossy(&document_pdf(&doc, "")).into_owned();
    let pages: usize = text
        .split("/Count ")
        .nth(1)
        .and_then(|rest| rest.split(' ').next())
        .and_then(|n| n.parse().ok())
        .expect("count");
    assert!((2..=400).contains(&pages));
}
