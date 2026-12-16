use std::fmt::Write as _;

use serde_json::Value;

const PAGE_WIDTH: f32 = 595.0;
const PAGE_HEIGHT: f32 = 842.0;
const MARGIN: f32 = 56.0;
const MAX_PAGES: usize = 400;
const WIDTHS: [u16; 95] = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
    611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
    667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
    222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

#[derive(Clone, Copy, PartialEq)]
enum Face {
    Regular,
    Bold,
}

struct Line {
    text: String,
    size: f32,
    face: Face,
    indent: f32,
    gap: f32,
}

fn winansi(character: char) -> u8 {
    match character {
        ' '..='~' | '\u{a0}'..='\u{ff}' => u8::try_from(u32::from(character)).unwrap_or(b'?'),
        '\u{2022}' => 0x95,
        '\u{2013}' => 0x96,
        '\u{2014}' => 0x97,
        '\u{2018}' => 0x91,
        '\u{2019}' => 0x92,
        '\u{201c}' => 0x93,
        '\u{201d}' => 0x94,
        '\u{2026}' => 0x85,
        '\u{20ac}' => 0x80,
        '\t' => b' ',
        _ => b'?',
    }
}

fn width(byte: u8, size: f32, face: Face) -> f32 {
    let units = match byte {
        b' '..=b'~' => f32::from(WIDTHS[usize::from(byte - b' ')]),
        _ => 556.0,
    };
    units * size / 1000.0 * if face == Face::Bold { 1.08 } else { 1.0 }
}

fn wrap(text: &str, size: f32, face: Face, limit: f32) -> Vec<Vec<u8>> {
    let mut lines = Vec::new();
    let mut current: Vec<u8> = Vec::new();
    let mut used = 0.0;
    for word in text.split_whitespace() {
        let bytes: Vec<u8> = word.chars().map(winansi).collect();
        let length: f32 = bytes.iter().map(|b| width(*b, size, face)).sum();
        let space = width(b' ', size, face);
        if !current.is_empty() && used + space + length > limit {
            lines.push(std::mem::take(&mut current));
            used = 0.0;
        }
        if !current.is_empty() {
            current.push(b' ');
            used += space;
        }
        for byte in bytes {
            let step = width(byte, size, face);
            if used + step > limit && !current.is_empty() {
                lines.push(std::mem::take(&mut current));
                used = 0.0;
            }
            current.push(byte);
            used += step;
        }
    }
    if !current.is_empty() || lines.is_empty() {
        lines.push(current);
    }
    lines
}

fn plain(node: &Value, out: &mut String) {
    match node.get("type").and_then(Value::as_str) {
        Some("text") => out.push_str(node.get("text").and_then(Value::as_str).unwrap_or_default()),
        Some("hardBreak") => out.push(' '),
        _ => {
            for child in node
                .get("content")
                .and_then(Value::as_array)
                .into_iter()
                .flatten()
            {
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
        face: Face::Bold,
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
        face: Face::Regular,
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
        face: Face::Regular,
        indent: 0.0,
        gap: 3.0,
    }
}

fn collect(node: &Value, lines: &mut Vec<Line>) {
    match node.get("type").and_then(Value::as_str).unwrap_or_default() {
        "heading" => lines.push(heading_line(node)),
        "paragraph" => lines.push(paragraph_line(node)),
        "table" => lines.extend(children(node).map(row_line)),
        _ => {
            for child in children(node) {
                collect(child, lines);
            }
        }
    }
}

struct Pages {
    streams: Vec<String>,
    current: String,
    y: f32,
}

impl Pages {
    fn finish(&mut self) {
        self.streams.push(std::mem::take(&mut self.current));
        self.y = PAGE_HEIGHT - MARGIN;
    }
}

fn layout(lines: &[Line]) -> Vec<String> {
    let mut pages = Pages {
        streams: Vec::new(),
        current: String::new(),
        y: PAGE_HEIGHT - MARGIN,
    };
    for line in lines {
        let leading = line.size * 1.3;
        let font = if line.face == Face::Bold { "F2" } else { "F1" };
        let limit = PAGE_WIDTH - 2.0 * MARGIN - line.indent;
        if pages.y < PAGE_HEIGHT - MARGIN {
            pages.y -= line.gap;
        }
        for chunk in wrap(&line.text, line.size, line.face, limit) {
            if pages.y - leading < MARGIN {
                if pages.streams.len() + 1 >= MAX_PAGES {
                    pages.finish();
                    return pages.streams;
                }
                pages.finish();
            }
            pages.y -= leading;
            let hex: String = chunk.iter().fold(String::new(), |mut hex, byte| {
                let _ = write!(hex, "{byte:02x}");
                hex
            });
            let _ = writeln!(
                pages.current,
                "BT /{font} {:.1} Tf {:.1} {:.1} Td <{hex}> Tj ET",
                line.size,
                MARGIN + line.indent,
                pages.y
            );
        }
    }
    pages.finish();
    pages.streams
}

pub fn document_pdf(model: &Value, title: &str) -> Vec<u8> {
    let mut lines = Vec::new();
    if !title.trim().is_empty() {
        lines.push(Line {
            text: title.trim().to_owned(),
            size: 22.0,
            face: Face::Bold,
            indent: 0.0,
            gap: 0.0,
        });
    }
    if let Some(doc) = model.get("doc") {
        collect(doc, &mut lines);
    }
    let streams = layout(&lines);
    let mut out: Vec<u8> = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n".to_vec();
    let mut offsets = Vec::new();
    let count = streams.len();
    let kids: String = (0..count).fold(String::new(), |mut kids, index| {
        let _ = write!(kids, "{} 0 R ", 5 + index * 2);
        kids
    });
    let mut objects: Vec<String> = vec![
        "<< /Type /Catalog /Pages 2 0 R >>".to_owned(),
        format!("<< /Type /Pages /Kids [{kids}] /Count {count} >>"),
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
            .to_owned(),
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
            .to_owned(),
    ];
    for (index, stream) in streams.iter().enumerate() {
        objects.push(format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {} 0 R >>",
            6 + index * 2
        ));
        objects.push(format!(
            "<< /Length {} >>\nstream\n{stream}endstream",
            stream.len()
        ));
    }
    for (index, body) in objects.iter().enumerate() {
        offsets.push(out.len());
        out.extend_from_slice(format!("{} 0 obj\n{body}\nendobj\n", index + 1).as_bytes());
    }
    let start = out.len();
    out.extend_from_slice(
        format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1).as_bytes(),
    );
    for offset in offsets {
        out.extend_from_slice(format!("{offset:010} 00000 n \n").as_bytes());
    }
    out.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n",
            objects.len() + 1
        )
        .as_bytes(),
    );
    out
}
