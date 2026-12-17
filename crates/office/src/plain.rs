use serde_json::{Map, Value, json};

const MAX_DEPTH: usize = 32;

fn kind(node: &Value) -> &str {
    node.get("type").and_then(Value::as_str).unwrap_or_default()
}

fn children(node: &Value) -> &[Value] {
    node.get("content")
        .and_then(Value::as_array)
        .map_or(&[], Vec::as_slice)
}

fn text_node(text: &str) -> Value {
    json!({"type": "text", "text": text})
}

fn flat_text(node: &Value, out: &mut String) {
    if let Some(text) = node.get("text").and_then(Value::as_str) {
        out.push_str(text);
    }
    for child in children(node) {
        flat_text(child, out);
    }
    if matches!(kind(node), "hardBreak" | "paragraph") {
        out.push('\n');
    }
}

fn inline(node: &Value, out: &mut Vec<Value>, depth: usize) {
    if depth > MAX_DEPTH {
        return;
    }
    match kind(node) {
        "text" | "hardBreak" | "tab" => out.push(node.clone()),
        "status" => {
            let text = node
                .pointer("/attrs/text")
                .and_then(Value::as_str)
                .unwrap_or_default();
            out.push(text_node(&format!("[{}]", text.to_uppercase())));
        }
        "due" => {
            let date = node
                .pointer("/attrs/date")
                .and_then(Value::as_str)
                .unwrap_or_default();
            out.push(text_node(&format!("[{date}]")));
        }
        "mention" => {
            let label = node
                .pointer("/attrs/label")
                .and_then(Value::as_str)
                .unwrap_or_default();
            out.push(text_node(&format!("@{}", label.trim_start_matches('@'))));
        }
        "image" => {
            let alt = node
                .pointer("/attrs/alt")
                .and_then(Value::as_str)
                .filter(|alt| !alt.is_empty())
                .unwrap_or("image");
            out.push(text_node(&format!("[{alt}]")));
        }
        _ => {
            for child in children(node) {
                inline(child, out, depth + 1);
            }
        }
    }
}

fn inlines(node: &Value) -> Vec<Value> {
    let mut out = Vec::new();
    for child in children(node) {
        inline(child, &mut out, 0);
    }
    out
}

fn paragraph(content: Vec<Value>) -> Value {
    json!({"type": "paragraph", "content": content})
}

fn keep_attrs(node: &Value, names: &[&str]) -> Value {
    let mut kept = Map::new();
    for name in names {
        if let Some(value) = node.pointer(&format!("/attrs/{name}")) {
            kept.insert((*name).to_owned(), value.clone());
        }
    }
    Value::Object(kept)
}

fn block(node: &Value, out: &mut Vec<Value>, depth: usize) {
    if depth > MAX_DEPTH {
        return;
    }
    match kind(node) {
        "paragraph" | "heading" => out.push(json!({
            "type": kind(node),
            "attrs": keep_attrs(node, &["level", "styleId", "list", "align"]),
            "content": inlines(node),
        })),
        "codeBlock" => {
            let mut text = String::new();
            flat_text(node, &mut text);
            for line in text.trim_end().split('\n') {
                out.push(paragraph(if line.is_empty() {
                    Vec::new()
                } else {
                    vec![text_node(line)]
                }));
            }
        }
        "expandTitle" => out.push(paragraph(inlines(node))),
        "fileEmbed" => out.push(embed_link(node, "name", "")),
        "issueEmbed" => out.push(embed_link(node, "title", "key")),
        "table" => out.push(table(node, depth)),
        "toc" | "childList" | "horizontalRule" | "opaqueBlock" => {}
        _ => {
            for child in children(node) {
                block(child, out, depth + 1);
            }
        }
    }
}

fn embed_link(node: &Value, title: &str, prefix: &str) -> Value {
    let read = |name: &str| {
        node.pointer(&format!("/attrs/{name}"))
            .and_then(Value::as_str)
            .unwrap_or_default()
    };
    let label = if prefix.is_empty() {
        read(title).to_owned()
    } else {
        format!("{} {}", read(prefix), read(title))
    };
    let mut link = text_node(label.trim());
    link["marks"] = json!([{"type": "link", "attrs": {"href": read("href")}}]);
    paragraph(vec![link])
}

fn blocks(node: &Value, depth: usize) -> Vec<Value> {
    let mut out = Vec::new();
    for child in children(node) {
        block(child, &mut out, depth + 1);
    }
    if out.is_empty() {
        out.push(paragraph(Vec::new()));
    }
    out
}

fn table(node: &Value, depth: usize) -> Value {
    let rows: Vec<Value> = children(node)
        .iter()
        .filter(|row| kind(row) == "tableRow")
        .map(|row| {
            let cells: Vec<Value> = children(row)
                .iter()
                .map(|cell| {
                    json!({
                        "type": "tableCell",
                        "attrs": keep_attrs(cell, &["colspan", "rowspan"]),
                        "content": blocks(cell, depth + 1),
                    })
                })
                .collect();
            json!({"type": "tableRow", "content": cells})
        })
        .collect();
    json!({"type": "table", "attrs": keep_attrs(node, &[]), "content": rows})
}

pub fn plain_document(model: &Value, title: &str) -> Value {
    let mut result = model.clone();
    let mut content = Vec::new();
    if !title.trim().is_empty() {
        content.push(json!({
            "type": "heading",
            "attrs": {"level": 1, "styleId": "Heading1"},
            "content": [text_node(title.trim())],
        }));
    }
    content.extend(blocks(model.get("doc").unwrap_or(&Value::Null), 0));
    result["doc"] = json!({"type": "doc", "content": content});
    result["media"] = json!([]);
    result["comments"] = json!([]);
    result
}
