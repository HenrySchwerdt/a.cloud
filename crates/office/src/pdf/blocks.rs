use serde_json::Value;

#[derive(Clone, Copy, PartialEq)]
pub enum Weight {
    Regular,
    Bold,
}

pub struct Line {
    pub text: String,
    pub size: f32,
    pub weight: Weight,
    pub indent: f32,
    pub gap: f32,
}

pub enum Item {
    Text(Line),
    Image { id: i64, alt: String },
}

const SOURCE_PREFIX: &str = "/wiki/attachments/";

fn image_id(node: &Value) -> Option<i64> {
    node.pointer("/attrs/src")
        .and_then(Value::as_str)?
        .strip_prefix(SOURCE_PREFIX)?
        .parse()
        .ok()
}

pub fn image_ids(node: &Value, found: &mut Vec<i64>) {
    if node.get("type").and_then(Value::as_str) == Some("image") {
        if let Some(id) = image_id(node).filter(|id| !found.contains(id)) {
            found.push(id);
        }
        return;
    }
    for child in children(node) {
        image_ids(child, found);
    }
}

fn plain(node: &Value, out: &mut String) {
    match node.get("type").and_then(Value::as_str) {
        Some("text") => out.push_str(node.get("text").and_then(Value::as_str).unwrap_or_default()),
        Some("hardBreak") => out.push(' '),
        _ => {
            for child in children(node) {
                plain(child, out);
            }
        }
    }
}

fn children(node: &Value) -> impl Iterator<Item = &Value> {
    node.get("content")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
}

pub fn title_line(title: &str) -> Line {
    Line {
        text: title.trim().to_owned(),
        size: 22.0,
        weight: Weight::Bold,
        indent: 0.0,
        gap: 0.0,
    }
}

fn heading_line(node: &Value) -> Line {
    let level = node
        .pointer("/attrs/level")
        .and_then(Value::as_u64)
        .unwrap_or(1)
        .clamp(1, 6);
    let size = [20.0, 16.0, 14.0, 12.5, 12.0, 11.0][usize::try_from(level - 1).unwrap_or(0)];
    let mut text = String::new();
    plain(node, &mut text);
    Line {
        text,
        size,
        weight: Weight::Bold,
        indent: 0.0,
        gap: size * 0.9,
    }
}

fn paragraph_line(node: &Value) -> Line {
    let mut text = String::new();
    plain(node, &mut text);
    let (marker, indent) = match node.pointer("/attrs/list") {
        Some(list) if list.is_object() => {
            let mark = list
                .get("text")
                .and_then(Value::as_str)
                .unwrap_or("\u{2022}");
            let level = list.get("level").and_then(Value::as_f64).unwrap_or(0.0);
            let mark = if mark.contains('%') { "-" } else { mark };
            (format!("{mark} "), 14.0 + level as f32 * 14.0)
        }
        _ => (String::new(), 0.0),
    };
    Line {
        text: format!("{marker}{text}"),
        size: 11.0,
        weight: Weight::Regular,
        indent,
        gap: if indent > 0.0 { 2.0 } else { 6.0 },
    }
}

fn row_line(row: &Value) -> Line {
    let cells: Vec<String> = children(row)
        .map(|cell| {
            let mut text = String::new();
            plain(cell, &mut text);
            text
        })
        .collect();
    Line {
        text: cells.join("  |  "),
        size: 10.5,
        weight: Weight::Regular,
        indent: 0.0,
        gap: 3.0,
    }
}

fn picture_item(node: &Value) -> Item {
    let alt = node
        .pointer("/attrs/alt")
        .and_then(Value::as_str)
        .filter(|alt| !alt.trim().is_empty())
        .unwrap_or("image");
    Item::Image {
        id: image_id(node).unwrap_or(-1),
        alt: alt.to_owned(),
    }
}

pub fn collect(node: &Value, items: &mut Vec<Item>) {
    match node.get("type").and_then(Value::as_str).unwrap_or_default() {
        "heading" => items.push(Item::Text(heading_line(node))),
        "paragraph" => items.push(Item::Text(paragraph_line(node))),
        "image" => items.push(picture_item(node)),
        "table" => items.extend(children(node).map(|row| Item::Text(row_line(row)))),
        _ => {
            for child in children(node) {
                collect(child, items);
            }
        }
    }
}
