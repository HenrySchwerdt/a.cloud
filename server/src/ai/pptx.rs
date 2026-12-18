use std::io::{Cursor, Read, Write};

use acloud_office::{Fill, Limits, OfficeKind, OfficeModel, Shape, Slide, SlideRun, TextBody};
use base64::Engine as _;
use base64::engine::general_purpose::STANDARD;
use serde_json::{Value, json};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

pub fn detect_kind(name: &str, mime: &str) -> Option<OfficeKind> {
    let lower = name.to_ascii_lowercase();
    if lower.ends_with(".pptx") || mime.contains("presentationml") {
        Some(OfficeKind::Presentation)
    } else if lower.ends_with(".docx") || mime.contains("wordprocessingml") {
        Some(OfficeKind::Document)
    } else if lower.ends_with(".xlsx") || mime.contains("spreadsheetml") {
        Some(OfficeKind::Spreadsheet)
    } else {
        None
    }
}

pub fn inspect_office(kind: OfficeKind, bytes: Vec<u8>) -> Result<Value, String> {
    let opened = acloud_office::open(kind, bytes, &Limits::default()).map_err(|e| e.to_string())?;
    match opened.model {
        OfficeModel::Presentation(deck) => {
            let slides: Vec<Value> = deck
                .slides
                .iter()
                .enumerate()
                .map(|(idx, slide)| {
                    json!({
                        "slideNumber": idx + 1,
                        "shapeCount": slide.shapes.len(),
                        "texts": slide_texts(slide),
                        "hasImages": slide.shapes.iter().any(|s| matches!(s, Shape::Image { .. })),
                    })
                })
                .collect();
            Ok(json!({
                "kind": "presentation",
                "slideCount": deck.slides.len(),
                "slides": slides,
            }))
        }
        OfficeModel::Document(doc) => {
            let val = serde_json::to_value(&doc.doc).unwrap_or(Value::Null);
            let text = doc_plain_text(&val);
            let preview: String = text.chars().take(6000).collect();
            Ok(json!({ "kind": "document", "text": preview }))
        }
        OfficeModel::Spreadsheet(wb) => {
            let sheets: Vec<Value> = wb
                .sheets
                .iter()
                .map(|s| json!({ "name": s.name, "cells": s.cells.len() }))
                .collect();
            Ok(json!({ "kind": "spreadsheet", "sheets": sheets }))
        }
    }
}

fn doc_plain_text(value: &Value) -> String {
    let mut out = String::new();
    collect_doc_text(value, &mut out);
    out
}

fn collect_doc_text(value: &Value, out: &mut String) {
    if let Some(text) = value.get("text").and_then(Value::as_str) {
        out.push_str(text);
    }
    if let Some(items) = value.get("content").and_then(Value::as_array) {
        for item in items {
            collect_doc_text(item, out);
        }
        if !out.is_empty() && !out.ends_with('\n') {
            out.push('\n');
        }
    }
}

fn slide_texts(slide: &Slide) -> Vec<String> {
    let mut lines = Vec::new();
    for shape in &slide.shapes {
        if let Shape::Text { text, .. } = shape {
            let joined = body_text(text);
            if !joined.is_empty() {
                lines.push(joined);
            }
        }
    }
    lines
}

fn body_text(body: &TextBody) -> String {
    body.paragraphs
        .iter()
        .map(|p| {
            p.runs
                .iter()
                .filter_map(|r| match r {
                    SlideRun::Text { text, .. } => Some(text.as_str()),
                    _ => None,
                })
                .collect::<Vec<_>>()
                .join("")
        })
        .filter(|line| !line.trim().is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

pub fn render_slide_svg(bytes: Vec<u8>, slide_number: usize) -> Result<String, String> {
    let opened = acloud_office::open(OfficeKind::Presentation, bytes, &Limits::default())
        .map_err(|e| e.to_string())?;
    let OfficeModel::Presentation(deck) = opened.model else {
        return Err("not a presentation".to_owned());
    };
    let idx = slide_number.saturating_sub(1);
    let slide = deck
        .slides
        .get(idx)
        .ok_or_else(|| format!("slide {slide_number} does not exist"))?;
    let w = (deck.size.cx.max(1) as f64) / 9525.0;
    let h = (deck.size.cy.max(1) as f64) / 9525.0;
    let bg = fill_color(slide.background.as_ref()).unwrap_or("#ffffff");
    let mut svg = format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {w:.1} {h:.1}\" width=\"960\" height=\"540\"><rect width=\"100%\" height=\"100%\" fill=\"{bg}\"/>"
    );
    for shape in &slide.shapes {
        render_shape(shape, &mut svg);
    }
    svg.push_str("</svg>");
    Ok(format!(
        "data:image/svg+xml;base64,{}",
        STANDARD.encode(svg)
    ))
}

fn fill_color(fill: Option<&Fill>) -> Option<&str> {
    match fill {
        Some(Fill::Solid { color, .. }) => Some(color.as_str()),
        Some(Fill::Opaque { color: Some(c), .. }) => Some(c.as_str()),
        _ => None,
    }
}

fn render_shape(shape: &Shape, out: &mut String) {
    match shape {
        Shape::Image { base, src, .. } => {
            if let Some(g) = &base.geometry {
                let (x, y, cx, cy) = emu_rect(g.x, g.y, g.cx, g.cy);
                let safe_src = escape_xml(src);
                out.push_str(&format!(
                    "<image x=\"{x:.1}\" y=\"{y:.1}\" width=\"{cx:.1}\" height=\"{cy:.1}\" preserveAspectRatio=\"xMidYMid slice\" href=\"{safe_src}\"/>"
                ));
            }
        }
        Shape::Text {
            base, fill, text, ..
        } => {
            if let Some(g) = &base.geometry {
                let (x, y, cx, cy) = emu_rect(g.x, g.y, g.cx, g.cy);
                if let Some(c) = fill_color(fill.as_ref()) {
                    out.push_str(&format!(
                        "<rect x=\"{x:.1}\" y=\"{y:.1}\" width=\"{cx:.1}\" height=\"{cy:.1}\" rx=\"4\" fill=\"{c}\"/>"
                    ));
                }
                let content = body_text(text);
                if !content.is_empty() {
                    render_text_lines(&content, x + 8.0, y + 24.0, out);
                }
            }
        }
        _ => {}
    }
}

fn render_text_lines(text: &str, x: f64, y: f64, out: &mut String) {
    for (idx, line) in text.lines().take(10).enumerate() {
        let ly = y + (idx as f64) * 22.0;
        let size = if idx == 0 { 18 } else { 14 };
        let weight = if idx == 0 { "600" } else { "400" };
        let safe = escape_xml(line);
        out.push_str(&format!(
            "<text x=\"{x:.1}\" y=\"{ly:.1}\" font-family=\"Inter,sans-serif\" font-size=\"{size}\" font-weight=\"{weight}\" fill=\"#18181b\">{safe}</text>"
        ));
    }
}

fn emu_rect(x: i64, y: i64, cx: i64, cy: i64) -> (f64, f64, f64, f64) {
    (
        x as f64 / 9525.0,
        y as f64 / 9525.0,
        cx.max(9525) as f64 / 9525.0,
        cy.max(9525) as f64 / 9525.0,
    )
}

fn escape_xml(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

pub fn embed_image_in_pptx(
    pptx_bytes: &[u8],
    slide_number: usize,
    image_bytes: &[u8],
    image_mime: &str,
    caption: Option<&str>,
) -> Result<Vec<u8>, String> {
    let ext = match image_mime {
        "image/png" => "png",
        "image/webp" => "webp",
        "image/gif" => "gif",
        _ => "jpeg",
    };
    let slide_path = format!("ppt/slides/slide{slide_number}.xml");
    let rels_path = format!("ppt/slides/_rels/slide{slide_number}.xml.rels");
    let media_name = format!(
        "ai_img_{slide_number}_{}.{ext}",
        acloud_core::secret::unix_now()
    );
    let media_path = format!("ppt/media/{media_name}");
    let rel_id = format!("rIdAi{}", acloud_core::secret::unix_now() % 100_000);

    let mut archive = ZipArchive::new(Cursor::new(pptx_bytes)).map_err(|e| e.to_string())?;
    let mut entries: Vec<(String, Vec<u8>)> = Vec::with_capacity(archive.len() + 2);
    let mut has_slide = false;
    let mut has_rels = false;

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        let name = entry.name().map_err(|e| e.to_string())?.into_owned();
        let mut buf = Vec::new();
        entry.read_to_end(&mut buf).map_err(|e| e.to_string())?;
        if name == slide_path {
            has_slide = true;
            let xml = String::from_utf8_lossy(&buf);
            buf = inject_pic_xml(&xml, &rel_id, caption).into_bytes();
        } else if name == rels_path {
            has_rels = true;
            let xml = String::from_utf8_lossy(&buf);
            buf = inject_rel_xml(&xml, &rel_id, &media_name).into_bytes();
        } else if name == "[Content_Types].xml" {
            let xml = String::from_utf8_lossy(&buf);
            buf = ensure_content_type(&xml, ext, image_mime).into_bytes();
        }
        entries.push((name, buf));
    }
    if !has_slide {
        return Err(format!("slide {slide_number} not found in presentation"));
    }
    if !has_rels {
        let fresh = format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"{rel_id}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"../media/{media_name}\"/></Relationships>"
        );
        entries.push((rels_path, fresh.into_bytes()));
    }
    entries.push((media_path, image_bytes.to_vec()));
    write_zip(&entries)
}

fn inject_pic_xml(xml: &str, rel_id: &str, caption: Option<&str>) -> String {
    let label = escape_xml(caption.unwrap_or("Inserted image"));
    let pic = format!(
        "<p:pic><p:nvPicPr><p:cNvPr id=\"9901\" name=\"{label}\"/><p:cNvPicPr><a:picLocks noChangeAspect=\"1\"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed=\"{rel_id}\"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x=\"4572000\" y=\"1371600\"/><a:ext cx=\"4114800\" cy=\"3086100\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></p:spPr></p:pic>"
    );
    xml.replacen("</p:spTree>", &format!("{pic}</p:spTree>"), 1)
}

fn inject_rel_xml(xml: &str, rel_id: &str, media_name: &str) -> String {
    let rel = format!(
        "<Relationship Id=\"{rel_id}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"../media/{media_name}\"/>"
    );
    xml.replacen("</Relationships>", &format!("{rel}</Relationships>"), 1)
}

fn ensure_content_type(xml: &str, ext: &str, mime: &str) -> String {
    let marker = format!("Extension=\"{ext}\"");
    if xml.contains(&marker) {
        return xml.to_owned();
    }
    let tag = format!("<Default Extension=\"{ext}\" ContentType=\"{mime}\"/>");
    xml.replacen("</Types>", &format!("{tag}</Types>"), 1)
}

fn write_zip(entries: &[(String, Vec<u8>)]) -> Result<Vec<u8>, String> {
    let mut cursor = Cursor::new(Vec::new());
    {
        let mut writer = ZipWriter::new(&mut cursor);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        for (name, data) in entries {
            writer.start_file(name, opts).map_err(|e| e.to_string())?;
            writer.write_all(data).map_err(|e| e.to_string())?;
        }
        writer.finish().map_err(|e| e.to_string())?;
    }
    Ok(cursor.into_inner())
}
