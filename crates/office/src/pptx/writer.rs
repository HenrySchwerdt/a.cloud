use std::collections::HashMap;

use crate::docx::Opaques;
use crate::error::{OfficeError, Result};
use crate::limits::Limits;
use crate::model::Shape;
use crate::rels::Rels;
use crate::xml::{Element, parse_xml, to_xml};

pub const NS: &str = "xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\" xmlns:p=\"http://schemas.openxmlformats.org/presentationml/2006/main\"";
pub const IMAGE_REL: &str =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";
pub const HYPERLINK_REL: &str =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink";

pub struct Sources<'a> {
    pub elements: &'a HashMap<String, Element>,
    pub shapes: &'a HashMap<String, Shape>,
}

pub struct Writer<'a> {
    pub rels: Rels,
    pub part: String,
    pub opaques: &'a Opaques,
    pub limits: Limits,
    pub new_media: Vec<(String, Vec<u8>)>,
    pub next_id: u32,
    pub own: Sources<'a>,
    pub others: Vec<Sources<'a>>,
    pub home: Option<usize>,
}

impl Writer<'_> {
    pub fn fragment(&self, xml: &str) -> Result<Element> {
        parse_xml(xml, &self.limits)
    }

    pub fn fresh_id(&mut self) -> u32 {
        self.next_id += 1;
        self.next_id
    }

    pub fn image_rel(&mut self, source: &str) -> Result<String> {
        if let Some(part) = source.strip_prefix("media:") {
            let target = relative_to(&self.part, part);
            return Ok(self.rels.internal_id(IMAGE_REL, &target));
        }
        let (extension, bytes) = decode(source)?;
        let name = format!("ppt/media/acloud{}.{extension}", self.new_media.len() + 1);
        let id = self
            .rels
            .internal_id(IMAGE_REL, &relative_to(&self.part, &name));
        self.new_media.push((name, bytes));
        Ok(id)
    }

    pub fn raw_from_anywhere(&mut self, id: &str, shape: &Shape) -> Result<Option<Element>> {
        if self.own.shapes.get(id) == Some(shape) {
            return Ok(self.own.elements.get(id).cloned());
        }
        for (index, source) in self.others.iter().enumerate() {
            if source.shapes.get(id) != Some(shape) {
                continue;
            }
            let Some(element) = source.elements.get(id) else {
                continue;
            };
            if self.home != Some(index) && has_references(&to_xml(element)) {
                return Err(OfficeError::Model(
                    "a shape with images or links cannot move to another slide yet".into(),
                ));
            }
            return Ok(Some(element.clone()));
        }
        Ok(None)
    }
}

pub const REFERENCES: [&str; 6] = [
    "r:embed=\"",
    "r:id=\"",
    "r:link=\"",
    "r:pict=\"",
    "r:dm=\"",
    "r:lo=\"",
];

pub fn has_references(xml: &str) -> bool {
    REFERENCES.iter().any(|attribute| xml.contains(attribute))
}

pub fn relative_to(from_part: &str, target_part: &str) -> String {
    let from: Vec<&str> = from_part.split('/').collect();
    let to: Vec<&str> = target_part.split('/').collect();
    let from_dir = &from[..from.len().saturating_sub(1)];
    let common = from_dir.iter().zip(&to).take_while(|(a, b)| a == b).count();
    let mut out: Vec<String> = vec!["..".to_owned(); from_dir.len() - common];
    out.extend(to[common..].iter().map(|s| (*s).to_owned()));
    out.join("/")
}

fn decode(source: &str) -> Result<(String, Vec<u8>)> {
    use base64::Engine;
    let rest = source
        .strip_prefix("data:")
        .ok_or_else(|| OfficeError::Model("image source".into()))?;
    let (head, data) = rest
        .split_once(',')
        .ok_or_else(|| OfficeError::Model("image data".into()))?;
    let extension = match head.split(';').next().unwrap_or_default() {
        "image/png" => "png",
        "image/jpeg" => "jpeg",
        "image/gif" => "gif",
        "image/webp" => "webp",
        "image/bmp" => "bmp",
        other => return Err(OfficeError::Model(format!("image type {other}"))),
    };
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data)
        .map_err(|error| OfficeError::Model(error.to_string()))?;
    Ok((extension.to_owned(), bytes))
}
