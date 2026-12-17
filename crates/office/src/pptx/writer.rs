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
    pub rels: Option<&'a Rels>,
    pub part: &'a str,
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

    fn adopt(&mut self, index: usize, element: &Element) -> Result<Element> {
        let source = &self.others[index];
        let (Some(rels), source_part) = (source.rels, source.part) else {
            return Err(OfficeError::Model(
                "a shape with images or links cannot move to another slide".into(),
            ));
        };
        let mut moved = element.clone();
        let mut mapped = Vec::new();
        collect_references(&moved, rels, source_part, &mut mapped)?;
        for (old, rel_kind, target, external) in mapped {
            let id = if external {
                self.rels.external_id(&target, &rel_kind)
            } else {
                let relative = relative_to(&self.part, &target);
                self.rels
                    .find_internal(&rel_kind, &relative)
                    .unwrap_or_else(|| self.rels.internal_id(&rel_kind, &relative))
            };
            rename_references(&mut moved, &old, &id);
        }
        Ok(moved)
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
                return self.adopt(index, element).map(Some);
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

const COPYABLE: [&str; 5] = ["image", "hyperlink", "video", "audio", "media"];

type Reference = (String, String, String, bool);

fn collect_references(
    element: &Element,
    rels: &Rels,
    source_part: &str,
    out: &mut Vec<Reference>,
) -> Result<()> {
    for (key, value) in &element.attrs {
        if !REFERENCES.contains(&format!("{key}=\"").as_str())
            || out.iter().any(|item| &item.0 == value)
        {
            continue;
        }
        let Some(rel) = rels.find(value) else {
            continue;
        };
        let kind = rel.kind.rsplit('/').next().unwrap_or_default();
        if !COPYABLE.contains(&kind) {
            return Err(OfficeError::Model(format!(
                "cannot move content with a {kind} relationship to another slide"
            )));
        }
        let target = if rel.external {
            rel.target.clone()
        } else {
            crate::rels::resolve_target(source_part, &rel.target)
        };
        out.push((value.clone(), rel.kind.clone(), target, rel.external));
    }
    for child in element.elements() {
        collect_references(child, rels, source_part, out)?;
    }
    Ok(())
}

fn rename_references(element: &mut Element, old: &str, new: &str) {
    let marker = format!("\u{0}{new}");
    rename_inner(element, old, &marker);
    strip_marker(element);
}

fn rename_inner(element: &mut Element, old: &str, marker: &str) {
    for (key, value) in &mut element.attrs {
        if REFERENCES.contains(&format!("{key}=\"").as_str()) && value == old {
            *value = marker.to_owned();
        }
    }
    for child in &mut element.children {
        if let crate::xml::Node::Element(inner) = child {
            rename_inner(inner, old, marker);
        }
    }
}

fn strip_marker(element: &mut Element) {
    for (_, value) in &mut element.attrs {
        if let Some(rest) = value.strip_prefix('\u{0}') {
            *value = rest.to_owned();
        }
    }
    for child in &mut element.children {
        if let crate::xml::Node::Element(inner) = child {
            strip_marker(inner);
        }
    }
}
