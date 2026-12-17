use std::collections::HashMap;

use super::color::fill_element;
use super::deck::{Deck, SlideBase};
use super::shape_write::emit_shape;
use super::shapes::shape_id;
use super::writer::{NS, REFERENCES, Sources, Writer, relative_to};
use crate::error::{OfficeError, Result};
use crate::model::{Fill, Slide};
use crate::rels::Rels;
use crate::xml::{splice, to_xml};

pub struct Output {
    pub xml: String,
    pub rels: Rels,
    pub media: Vec<(String, Vec<u8>)>,
}

const COPYABLE: [&str; 5] = ["image", "hyperlink", "video", "audio", "media"];

fn max_id(shapes: &HashMap<String, crate::model::Shape>) -> u32 {
    shapes
        .keys()
        .filter_map(|id| id.strip_prefix("sh")?.parse::<u32>().ok())
        .max()
        .unwrap_or(1)
}

fn highest_id(slide: &Slide) -> u32 {
    slide
        .shapes
        .iter()
        .filter_map(|shape| shape_id(shape).strip_prefix("sh")?.parse::<u32>().ok())
        .max()
        .unwrap_or(1)
}

fn others<'a>(deck: &'a Deck, skip: Option<&str>) -> Vec<Sources<'a>> {
    deck.slides
        .iter()
        .filter(|slide| Some(slide.id.as_str()) != skip)
        .map(|slide| Sources {
            elements: &slide.elements,
            shapes: &slide.shapes,
            rels: Some(&slide.rels),
            part: &slide.part,
        })
        .collect()
}

fn shape_tag(xml: &str, attribute: &str) -> Vec<String> {
    let mut found = Vec::new();
    let mut rest = xml;
    while let Some(at) = rest.find(attribute) {
        let after = &rest[at + attribute.len()..];
        if let Some(end) = after.find('"') {
            found.push(after[..end].to_owned());
        }
        rest = after;
    }
    found
}

fn check_copyable(rels: &Rels, xml: &str) -> Result<()> {
    for attribute in REFERENCES {
        for id in shape_tag(xml, attribute) {
            let Some(rel) = rels.find(&id) else { continue };
            let kind = rel.kind.rsplit('/').next().unwrap_or_default();
            if !COPYABLE.contains(&kind) {
                return Err(OfficeError::Model(format!(
                    "cannot copy content with a {kind} relationship"
                )));
            }
        }
    }
    Ok(())
}

fn set_layout(rels: &mut Rels, part: &str, layout_part: &str) {
    let target = relative_to(part, layout_part);
    match rels.items.iter_mut().find(|r| r.kind_is("slideLayout")) {
        Some(rel) => {
            if rel.target != target {
                rel.target = target;
                rels.changed = true;
            }
        }
        None => {
            rels.internal_id(
                "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout",
                &target,
            );
        }
    }
}

fn background_xml(writer: &Writer<'_>, fill: &Fill) -> Option<String> {
    let element = fill_element(fill, writer.opaques, &writer.limits)?;
    Some(format!(
        "<p:bg><p:bgPr>{}<a:effectLst/></p:bgPr></p:bg>",
        to_xml(&element)
    ))
}

pub fn patch_slide(
    deck: &Deck,
    base: &SlideBase,
    new: &Slide,
    layout_part: Option<&str>,
) -> Result<Output> {
    let mut writer = Writer {
        rels: base.rels.clone(),
        part: base.part.clone(),
        opaques: &deck.opaques,
        limits: deck.limits,
        new_media: Vec::new(),
        next_id: max_id(&base.shapes),
        own: Sources {
            elements: &base.elements,
            shapes: &base.shapes,
            rels: Some(&base.rels),
            part: &base.part,
        },
        others: others(deck, Some(&base.id)),
        home: None,
    };
    if let Some(layout_part) = layout_part {
        set_layout(&mut writer.rels, &base.part, layout_part);
    }
    let content = tree_content(&mut writer, base, new)?;
    let mut edits = vec![base.tree.replace_content(content)];
    if base.model.background != new.background {
        edits.extend(background_edit(&writer, base, new)?);
    }
    let mut xml = splice(&base.xml, &mut edits);
    if base.model.hidden != new.hidden {
        xml = set_show(&xml, new.hidden);
    }
    Ok(Output {
        xml,
        rels: writer.rels,
        media: writer.new_media,
    })
}

fn tree_content(writer: &mut Writer<'_>, base: &SlideBase, new: &Slide) -> Result<String> {
    let (mut head, mut tail, mut seen) = (String::new(), String::new(), false);
    for (span, id) in base.tree.children.iter().zip(&base.order) {
        match (id, seen) {
            (Some(_), _) => seen = true,
            (None, false) => head.push_str(span.slice(&base.xml)),
            (None, true) => tail.push_str(span.slice(&base.xml)),
        }
    }
    let mut shapes = String::new();
    for shape in &new.shapes {
        let id = shape_id(shape);
        let raw = base
            .order
            .iter()
            .position(|o| o.as_deref() == Some(id))
            .filter(|_| base.model.shapes.iter().any(|old| old == shape))
            .and_then(|index| base.tree.children.get(index));
        match raw {
            Some(span) => shapes.push_str(span.slice(&base.xml)),
            None => shapes.push_str(&to_xml(&emit_shape(writer, shape)?)),
        }
    }
    Ok(format!("{head}{shapes}{tail}"))
}

fn background_edit(
    writer: &Writer<'_>,
    base: &SlideBase,
    new: &Slide,
) -> Result<Option<(usize, usize, String)>> {
    let cslide = crate::xml::container(&base.xml, &["sld", "cSld"])?;
    let existing = cslide
        .children
        .iter()
        .find(|s| crate::xml::local(&s.name) == "bg");
    let replacement = new
        .background
        .as_ref()
        .and_then(|fill| background_xml(writer, fill));
    Ok(match (existing, replacement) {
        (Some(span), Some(text)) => Some((span.start, span.end, text)),
        (Some(span), None) => Some((span.start, span.end, String::new())),
        (None, Some(text)) => Some((cslide.content_start, cslide.content_start, text)),
        (None, None) => None,
    })
}

fn set_show(xml: &str, hidden: bool) -> String {
    let Some(start) = xml.find("<p:sld ").or_else(|| xml.find("<p:sld>")) else {
        return xml.to_owned();
    };
    let Some(length) = xml[start..].find('>') else {
        return xml.to_owned();
    };
    let tag = &xml[start..start + length];
    let cleaned = match tag.find(" show=\"") {
        Some(at) => {
            let value_end = tag[at + 7..]
                .find('"')
                .map_or(tag.len(), |e| at + 7 + e + 1);
            format!("{}{}", &tag[..at], &tag[value_end..])
        }
        None => tag.to_owned(),
    };
    let added = if hidden { " show=\"0\"" } else { "" };
    format!(
        "{}{}{}{}",
        &xml[..start],
        cleaned,
        added,
        &xml[start + length..]
    )
}

pub fn build_slide(deck: &Deck, new: &Slide, part: &str, layout_part: &str) -> Result<Output> {
    let donor = deck.slides.iter().position(|slide| {
        new.shapes
            .iter()
            .any(|shape| slide.shapes.get(shape_id(shape)) == Some(shape))
    });
    let (no_elements, no_shapes) = (HashMap::new(), HashMap::new());
    let mut rels = donor
        .map(|d| deck.slides[d].rels.clone())
        .unwrap_or_default();
    rels.items
        .retain(|rel| !rel.kind_is("slideLayout") && !rel.kind_is("notesSlide"));
    rels.changed = true;
    let mut writer = Writer {
        rels,
        part: part.to_owned(),
        opaques: &deck.opaques,
        limits: deck.limits,
        new_media: Vec::new(),
        next_id: highest_id(new),
        own: Sources {
            elements: &no_elements,
            shapes: &no_shapes,
            rels: None,
            part: "",
        },
        others: others(deck, None),
        home: donor,
    };
    set_layout(&mut writer.rels, part, layout_part);
    let mut shapes = String::new();
    for shape in &new.shapes {
        shapes.push_str(&to_xml(&emit_shape(&mut writer, shape)?));
    }
    let background = new
        .background
        .as_ref()
        .and_then(|fill| background_xml(&writer, fill))
        .unwrap_or_default();
    let show = if new.hidden { " show=\"0\"" } else { "" };
    let xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<p:sld {NS}{show}><p:cSld>{background}<p:spTree><p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/><a:chOff x=\"0\" y=\"0\"/><a:chExt cx=\"0\" cy=\"0\"/></a:xfrm></p:grpSpPr>{shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>"
    );
    check_copyable(&writer.rels, &xml)?;
    Ok(Output {
        xml,
        rels: writer.rels,
        media: writer.new_media,
    })
}
