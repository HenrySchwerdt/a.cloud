mod blocks;
mod file;
mod font;
mod layout;
mod picture;

use std::fmt::Write as _;

use serde_json::Value;

use blocks::{Item, collect, image_ids, title_line};
use file::{File, deflate};
use font::Fonts;
use layout::{PAGE_HEIGHT, PAGE_WIDTH, layout};
use picture::{Picture, decode};

pub const MAX_PICTURES: usize = 24;

pub fn pdf_image_ids(model: &Value) -> Vec<i64> {
    let mut found = Vec::new();
    if let Some(doc) = model.get("doc") {
        image_ids(doc, &mut found);
    }
    found.truncate(MAX_PICTURES);
    found
}

pub fn document_pdf(model: &Value, title: &str, images: &[(i64, Vec<u8>)]) -> Vec<u8> {
    documents_pdf(&[(title, model)], images)
}

pub fn documents_pdf(entries: &[(&str, &Value)], images: &[(i64, Vec<u8>)]) -> Vec<u8> {
    let Some(mut fonts) = Fonts::new() else {
        return Vec::new();
    };
    let mut items = Vec::new();
    let mut referenced = Vec::new();
    for (title, model) in entries {
        if !title.trim().is_empty() {
            let mut line = title_line(title);
            if !items.is_empty() {
                line.gap = 24.0;
            }
            items.push(Item::Text(line));
        }
        if let Some(doc) = model.get("doc") {
            collect(doc, &mut items);
        }
        referenced.extend(pdf_image_ids(model));
    }
    let pictures: Vec<(i64, Picture)> = images
        .iter()
        .filter(|(id, _)| referenced.contains(id))
        .take(MAX_PICTURES)
        .filter_map(|(id, bytes)| decode(bytes).map(|picture| (*id, picture)))
        .collect();
    let streams = layout(&items, &mut fonts, &pictures);
    assemble(&streams, &mut fonts, &pictures)
}

fn assemble(streams: &[String], fonts: &mut Fonts, pictures: &[(i64, Picture)]) -> Vec<u8> {
    let mut file = File::new();
    let catalog = file.reserve();
    let pages = file.reserve();
    let regular = fonts.regular.write(&mut file, "AAAAAA+LiberationSans");
    let bold = fonts.bold.write(&mut file, "AAAAAB+LiberationSans-Bold");
    let mut resources = format!(
        "/Font << /F1 {} 0 R /F2 {} 0 R >>",
        regular.unwrap_or(0),
        bold.unwrap_or(0)
    );
    if !pictures.is_empty() {
        resources.push_str(" /XObject << ");
        for (index, (_, picture)) in pictures.iter().enumerate() {
            let _ = write!(resources, "/Im{index} {} 0 R ", picture.write(&mut file));
        }
        resources.push_str(">>");
    }
    let mut kids = String::new();
    for content in streams {
        let data = file.add_stream("/Filter /FlateDecode", &deflate(content.as_bytes()));
        let page = file.add_text(&format!(
            "<< /Type /Page /Parent {pages} 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] /Resources << {resources} >> /Contents {data} 0 R >>"
        ));
        let _ = write!(kids, "{page} 0 R ");
    }
    file.set(
        catalog,
        format!("<< /Type /Catalog /Pages {pages} 0 R >>").into_bytes(),
    );
    file.set(
        pages,
        format!("<< /Type /Pages /Kids [{kids}] /Count {} >>", streams.len()).into_bytes(),
    );
    file.finish(catalog)
}
