use std::collections::HashSet;

use super::deck::Deck;
use super::notes;
use super::slide_save::{Output, build_slide, patch_slide};
use super::writer::relative_to;
use crate::content_types::{ensure_default, ensure_override, remove_override};
use crate::error::{OfficeError, Result};
use crate::model::{PresentationModel, Slide};
use crate::package::Package;
use crate::rels::rels_name;
use crate::xml::{Element, Node, to_xml};

const SLIDE_REL: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide";
const SLIDE_TYPE: &str = "application/vnd.openxmlformats-officedocument.presentationml.slide+xml";

fn layout_part(deck: &Deck, id: &str) -> Result<String> {
    deck.layout_parts
        .get(id)
        .cloned()
        .ok_or_else(|| OfficeError::Model(format!("unknown layout {id}")))
}

pub fn validate(deck: &Deck, model: &PresentationModel) -> Result<()> {
    let mut seen = HashSet::new();
    for slide in &model.slides {
        if !seen.insert(slide.id.as_str()) {
            return Err(OfficeError::Model(format!(
                "slide {} appears twice",
                slide.id
            )));
        }
        if slide.id.starts_with("sl") && !deck.slides.iter().any(|b| b.id == slide.id) {
            return Err(OfficeError::Model(format!("unknown slide {}", slide.id)));
        }
        if !deck.layout_parts.contains_key(&slide.layout_id)
            && deck
                .slides
                .iter()
                .find(|b| b.id == slide.id)
                .is_none_or(|b| b.model.layout_id != slide.layout_id)
        {
            return Err(OfficeError::Model(format!(
                "unknown layout {}",
                slide.layout_id
            )));
        }
    }
    if model.slides.is_empty() {
        return Err(OfficeError::Model(
            "a presentation needs at least one slide".into(),
        ));
    }
    Ok(())
}

fn write_output(package: &mut Package, part: &str, output: Output) -> Result<()> {
    package.set(part, output.xml.into_bytes())?;
    output.rels.store(package, part)?;
    for (name, bytes) in output.media {
        if let Some(extension) = name.rsplit('.').next() {
            ensure_default(package, extension, super::mime_of(extension))?;
        }
        package.set(&name, bytes)?;
    }
    Ok(())
}

fn update_existing(
    package: &mut Package,
    deck: &mut Deck,
    index: usize,
    slide: &Slide,
) -> Result<()> {
    let base = &deck.slides[index];
    if base.model == *slide {
        return Ok(());
    }
    let layout = if base.model.layout_id == slide.layout_id {
        None
    } else {
        Some(layout_part(deck, &slide.layout_id)?)
    };
    let part = base.part.clone();
    let mut output = patch_slide(deck, base, slide, layout.as_deref())?;
    match (&base.notes_part, &base.model.notes, &slide.notes) {
        (Some(_), old, Some(new)) if old.as_ref() != Some(new) => {
            notes::patch_existing(package, deck, base, old.as_ref(), new)?;
        }
        (None, _, Some(new)) if notes::has_text(new) => {
            notes::create(package, deck, &part, &mut output.rels, new)?;
        }
        _ => {}
    }
    write_output(package, &part, output)
}

fn free_slide_part(package: &Package) -> String {
    let mut number = 1;
    while package.contains(&format!("ppt/slides/slide{number}.xml")) {
        number += 1;
    }
    format!("ppt/slides/slide{number}.xml")
}

fn add_new(package: &mut Package, deck: &mut Deck, slide: &Slide, number: u32) -> Result<String> {
    let part = free_slide_part(package);
    let layout = layout_part(deck, &slide.layout_id)?;
    let mut output = build_slide(deck, slide, &part, &layout)?;
    if let Some(new) = slide.notes.as_ref().filter(|n| notes::has_text(n)) {
        notes::create(package, deck, &part, &mut output.rels, new)?;
    }
    write_output(package, &part, output)?;
    ensure_override(package, &part, SLIDE_TYPE)?;
    let rel_id = deck
        .rels
        .internal_id(SLIDE_REL, &relative_to(&deck.part, &part));
    let _ = number;
    Ok(rel_id)
}

fn remove_slide(package: &mut Package, deck: &mut Deck, index: usize) -> Result<()> {
    let base = &deck.slides[index];
    let (part, rel_id, notes_part) = (
        base.part.clone(),
        base.rel_id.clone(),
        base.notes_part.clone(),
    );
    deck.rels.items.retain(|rel| rel.id != rel_id);
    deck.rels.changed = true;
    for name in std::iter::once(part).chain(notes_part) {
        package.remove(&name);
        package.remove(&rels_name(&name));
        remove_override(package, &name)?;
    }
    Ok(())
}

fn id_list(entries: &[(u32, String)]) -> Element {
    let mut list = Element::new("p:sldIdLst");
    for (id, rel) in entries {
        let mut entry = Element::new("p:sldId");
        entry.set_attr("id", &id.to_string());
        entry.set_attr("r:id", rel);
        list.push(entry);
    }
    list
}

fn replace_list(root: &mut Element, list: Element) {
    match root
        .children
        .iter()
        .position(|n| matches!(n, Node::Element(e) if e.local_name() == "sldIdLst"))
    {
        Some(at) => root.children[at] = Node::Element(list),
        None => {
            let at = root
                .children
                .iter()
                .position(|n| matches!(n, Node::Element(e) if e.local_name() == "sldSz"))
                .unwrap_or(root.children.len());
            root.children.insert(at, Node::Element(list));
        }
    }
}

fn each_section_list(element: &mut Element, visit: &mut dyn FnMut(&mut Element)) {
    if element.local_name() == "section" {
        if let Some(list) = element.child_mut("sldIdLst") {
            visit(list);
        }
        return;
    }
    for node in &mut element.children {
        if let Node::Element(child) = node {
            each_section_list(child, visit);
        }
    }
}

fn section_entry(list: &Element, number: u32) -> Element {
    let prefix = list
        .name
        .rsplit_once(':')
        .map_or(String::new(), |(p, _)| format!("{p}:"));
    let mut entry = Element::new(&format!("{prefix}sldId"));
    entry.set_attr("id", &number.to_string());
    entry
}

fn keep_sections_consistent(
    root: &mut Element,
    removed: &HashSet<String>,
    added: &[(u32, Option<u32>)],
) {
    each_section_list(root, &mut |list| {
        list.children.retain(
            |n| !matches!(n, Node::Element(e) if e.attr("id").is_some_and(|v| removed.contains(v))),
        );
    });
    for (number, previous) in added {
        let mut placed = false;
        each_section_list(root, &mut |list| {
            let wanted = previous.map(|p| p.to_string());
            let at = list.children.iter().position(|n| {
                matches!(n, Node::Element(e) if wanted.is_some() && e.attr("id") == wanted.as_deref())
            });
            if let (false, Some(at)) = (placed, at) {
                let entry = section_entry(list, *number);
                list.children.insert(at + 1, Node::Element(entry));
                placed = true;
            }
        });
        if !placed {
            let mut first = true;
            each_section_list(root, &mut |list| {
                if first {
                    let entry = section_entry(list, *number);
                    list.push(entry);
                    first = false;
                }
            });
        }
    }
}

pub fn apply(package: &mut Package, deck: &mut Deck, model: &PresentationModel) -> Result<()> {
    let original = deck.slides.len();
    let mut next_number = deck
        .slides
        .iter()
        .map(|s| s.sld_id)
        .max()
        .unwrap_or(255)
        .max(255);
    let mut entries: Vec<(u32, String)> = Vec::new();
    let mut kept = HashSet::new();
    let mut added: Vec<(u32, Option<u32>)> = Vec::new();
    for slide in &model.slides {
        let existing = deck.slides[..original]
            .iter()
            .position(|b| b.id == slide.id);
        match existing {
            Some(index) => {
                update_existing(package, deck, index, slide)?;
                kept.insert(index);
                entries.push((deck.slides[index].sld_id, deck.slides[index].rel_id.clone()));
            }
            None => {
                next_number += 1;
                let number = next_number;
                let rel = add_new(package, deck, slide, number)?;
                added.push((number, entries.last().map(|(id, _)| *id)));
                entries.push((number, rel));
            }
        }
    }
    let removed: HashSet<String> = (0..original)
        .filter(|i| !kept.contains(i))
        .map(|i| deck.slides[i].sld_id.to_string())
        .collect();
    for index in (0..original).rev().filter(|i| !kept.contains(i)) {
        remove_slide(package, deck, index)?;
    }
    let before: Vec<(u32, String)> = deck.slides[..original]
        .iter()
        .map(|b| (b.sld_id, b.rel_id.clone()))
        .collect();
    if entries == before && !deck.rels.changed {
        return Ok(());
    }
    replace_list(&mut deck.root, id_list(&entries));
    keep_sections_consistent(&mut deck.root, &removed, &added);
    let xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n{}",
        to_xml(&deck.root)
    );
    package.set(&deck.part, xml.into_bytes())?;
    deck.rels.store(package, &deck.part)
}
