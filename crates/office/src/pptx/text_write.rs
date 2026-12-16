use super::color::solid_fill_element;
use crate::model::{Bullet, SlideParagraph, SlideRun, TextBody};
use crate::xml::{Element, Node};

pub type Links<'a> = &'a mut dyn FnMut(&str) -> String;

const BULLETS: [&str; 3] = ["buNone", "buChar", "buAutoNum"];
const SPACING: [&str; 3] = ["lnSpc", "spcBef", "spcAft"];

fn text_element(name: &str, text: &str) -> Element {
    let mut element = Element::new(name);
    element.children.push(Node::Text(text.to_owned()));
    element
}

fn spacing_element(name: &str, child: &str, value: String) -> Element {
    let mut inner = Element::new(child);
    inner.set_attr("val", &value);
    let mut outer = Element::new(name);
    outer.push(inner);
    outer
}

fn align_word(value: &str) -> &'static str {
    match value {
        "center" => "ctr",
        "right" => "r",
        "justify" => "just",
        _ => "l",
    }
}

fn patch_properties(properties: &mut Element, paragraph: &SlideParagraph) {
    properties.remove_attr("algn");
    if let Some(align) = &paragraph.align {
        properties.set_attr("algn", align_word(align));
    }
    properties.remove_attr("lvl");
    if paragraph.level > 0 {
        properties.set_attr("lvl", &paragraph.level.to_string());
    }
    let kept: Vec<Node> = properties
        .children
        .drain(..)
        .filter(|node| {
            !matches!(node, Node::Element(e) if SPACING.contains(&e.local_name()) || BULLETS.contains(&e.local_name()))
        })
        .collect();
    let (before_bullets, after_bullets): (Vec<Node>, Vec<Node>) = kept.into_iter().partition(|node| {
        matches!(node, Node::Element(e) if e.local_name().starts_with("buClr") || e.local_name().starts_with("buSz") || e.local_name().starts_with("buFont"))
    });
    let mut rebuilt: Vec<Node> = Vec::new();
    if let Some(line) = paragraph.line_spacing {
        rebuilt.push(Node::Element(spacing_element(
            "a:lnSpc",
            "a:spcPct",
            format!("{}", (line * 100_000.0).round() as i64),
        )));
    }
    if let Some(value) = paragraph.space_before {
        rebuilt.push(Node::Element(spacing_element(
            "a:spcBef",
            "a:spcPts",
            format!("{}", (value * 100.0).round() as i64),
        )));
    }
    if let Some(value) = paragraph.space_after {
        rebuilt.push(Node::Element(spacing_element(
            "a:spcAft",
            "a:spcPts",
            format!("{}", (value * 100.0).round() as i64),
        )));
    }
    rebuilt.extend(before_bullets);
    match &paragraph.bullet {
        Some(Bullet::None) => rebuilt.push(Node::Element(Element::new("a:buNone"))),
        Some(Bullet::Char { char }) => {
            let mut element = Element::new("a:buChar");
            element.set_attr("char", char);
            rebuilt.push(Node::Element(element));
        }
        Some(Bullet::Auto { scheme }) => {
            let mut element = Element::new("a:buAutoNum");
            element.set_attr("type", scheme);
            rebuilt.push(Node::Element(element));
        }
        None => {}
    }
    rebuilt.extend(after_bullets);
    properties.children = rebuilt;
}

pub struct Style<'a> {
    pub bold: Option<bool>,
    pub italic: Option<bool>,
    pub underline: Option<bool>,
    pub strike: Option<bool>,
    pub size: Option<f64>,
    pub color: Option<&'a str>,
    pub font: Option<&'a str>,
}

fn flag_attr(properties: &mut Element, key: &str, value: Option<bool>) {
    properties.remove_attr(key);
    if let Some(value) = value {
        properties.set_attr(key, if value { "1" } else { "0" });
    }
}

fn apply_style(properties: &mut Element, style: &Style<'_>) {
    flag_attr(properties, "b", style.bold);
    flag_attr(properties, "i", style.italic);
    properties.remove_attr("u");
    if let Some(value) = style.underline {
        properties.set_attr("u", if value { "sng" } else { "none" });
    }
    properties.remove_attr("strike");
    if let Some(value) = style.strike {
        properties.set_attr("strike", if value { "sngStrike" } else { "noStrike" });
    }
    properties.remove_attr("sz");
    if let Some(value) = style.size {
        properties.set_attr("sz", &format!("{}", (value * 100.0).round() as i64));
    }
    if let Some(color) = style.color {
        properties.remove_child("solidFill");
        properties
            .children
            .insert(0, Node::Element(solid_fill_element(color, None)));
    }
    if let Some(font) = style.font {
        properties.remove_child("latin");
        let mut latin = Element::new("a:latin");
        latin.set_attr("typeface", font);
        properties.push(latin);
    }
}

fn emit_run(run: &SlideRun, base: Option<&Element>, links: Links<'_>) -> Element {
    match run {
        SlideRun::Break => Element::new("a:br"),
        SlideRun::Field { field, text } => {
            let mut element = Element::new("a:fld");
            element.set_attr("id", "{00000000-0000-0000-0000-000000000000}");
            element.set_attr("type", field);
            element.push(text_element("a:t", text));
            element
        }
        SlideRun::Text {
            text,
            bold,
            italic,
            underline,
            strike,
            size,
            color,
            font_family,
            href,
        } => {
            let mut properties = base
                .and_then(|b| b.child("rPr"))
                .cloned()
                .unwrap_or_else(|| Element::new("a:rPr"));
            let style = Style {
                bold: *bold,
                italic: *italic,
                underline: *underline,
                strike: *strike,
                size: *size,
                color: color.as_deref(),
                font: font_family.as_deref(),
            };
            apply_style(&mut properties, &style);
            properties.remove_child("hlinkClick");
            if let Some(target) = href {
                let mut link = Element::new("a:hlinkClick");
                link.set_attr("r:id", &links(target));
                properties.push(link);
            }
            if properties.attr("lang").is_none() {
                properties.set_attr("lang", "en-US");
            }
            let mut element = Element::new("a:r");
            element.push(properties);
            element.push(text_element("a:t", text));
            element
        }
    }
}

fn is_run(element: &Element) -> bool {
    matches!(element.local_name(), "r" | "br" | "fld")
}

fn emit_paragraph(base: Option<&Element>, paragraph: &SlideParagraph, links: Links<'_>) -> Element {
    let mut element = Element::new("a:p");
    let mut properties = base
        .and_then(|b| b.child("pPr"))
        .cloned()
        .unwrap_or_else(|| Element::new("a:pPr"));
    patch_properties(&mut properties, paragraph);
    if !properties.children.is_empty() || !properties.attrs.is_empty() {
        element.push(properties);
    }
    let base_runs: Vec<&Element> = base
        .map(|b| b.elements().filter(|e| is_run(e)).collect())
        .unwrap_or_default();
    for (index, run) in paragraph.runs.iter().enumerate() {
        element.push(emit_run(run, base_runs.get(index).copied(), links));
    }
    if let Some(end) = base.and_then(|b| b.child("endParaRPr")) {
        element.push(end.clone());
    }
    element
}

fn patch_body_properties(properties: &mut Element, body: &TextBody) {
    properties.remove_attr("anchor");
    if let Some(anchor) = &body.anchor {
        properties.set_attr(
            "anchor",
            match anchor.as_str() {
                "middle" => "ctr",
                "bottom" => "b",
                _ => "t",
            },
        );
    }
    properties.remove_attr("wrap");
    if body.wrap == Some(false) {
        properties.set_attr("wrap", "none");
    }
    if let Some(mode) = &body.autofit {
        for name in ["noAutofit", "normAutofit", "spAutoFit"] {
            properties.remove_child(name);
        }
        let name = match mode.as_str() {
            "shrink" => "a:normAutofit",
            "resize" => "a:spAutoFit",
            _ => "a:noAutofit",
        };
        properties.push(Element::new(name));
    }
}

pub fn emit_body(
    tag: &str,
    base: Option<(&Element, &TextBody)>,
    new: &TextBody,
    links: Links<'_>,
) -> Element {
    let mut body = base.map_or_else(|| Element::new(tag), |(element, _)| element.clone());
    body.children
        .retain(|node| !matches!(node, Node::Element(e) if e.local_name() == "p"));
    if body.child("bodyPr").is_none() {
        body.children
            .insert(0, Node::Element(Element::new("a:bodyPr")));
    }
    if body.child("lstStyle").is_none() {
        let at = 1.min(body.children.len());
        body.children
            .insert(at, Node::Element(Element::new("a:lstStyle")));
    }
    if base.is_none_or(|(_, model)| {
        (model.anchor.as_ref(), model.wrap, model.autofit.as_ref())
            != (new.anchor.as_ref(), new.wrap, new.autofit.as_ref())
    }) && let Some(properties) = body.child_mut("bodyPr")
    {
        patch_body_properties(properties, new);
    }
    let base_paragraphs: Vec<&Element> = base
        .map(|(e, _)| e.elements().filter(|p| p.local_name() == "p").collect())
        .unwrap_or_default();
    for (index, paragraph) in new.paragraphs.iter().enumerate() {
        let original = base_paragraphs.get(index).copied();
        let unchanged = base.and_then(|(_, model)| model.paragraphs.get(index)) == Some(paragraph);
        match original.filter(|_| unchanged) {
            Some(raw) => body.push(raw.clone()),
            None => body.push(emit_paragraph(original, paragraph, links)),
        }
    }
    if new.paragraphs.is_empty() {
        body.push(Element::new("a:p"));
    }
    body
}
