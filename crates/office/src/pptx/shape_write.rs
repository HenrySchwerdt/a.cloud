use super::color::{fill_element, replace_fill, solid_fill_element};
use super::geometry::{line_geometry, write_xfrm};
use super::shapes::shape_id;
use super::text_write::emit_body;
use super::writer::{HYPERLINK_REL, Writer};
use crate::error::{OfficeError, Result};
use crate::model::{Fill, Line, Shape, ShapeBase, TextBody};
use crate::xml::{Element, Node};

const EMU_PER_POINT: f64 = 12_700.0;

pub fn emit_shape(writer: &mut Writer<'_>, shape: &Shape) -> Result<Element> {
    let id = shape_id(shape).to_owned();
    if let Some(raw) = writer.raw_from_anywhere(&id, shape)? {
        return Ok(raw);
    }
    let old = writer.own.shapes.get(&id).cloned();
    let element = writer.own.elements.get(&id).cloned();
    match (element, old) {
        (Some(element), Some(old)) => patch_shape(writer, &element, &old, shape),
        _ => super::shape_build::build_shape(writer, shape),
    }
}

pub(super) fn properties_name(element: &Element) -> Option<&'static str> {
    match element.local_name() {
        "sp" => Some("nvSpPr"),
        "pic" => Some("nvPicPr"),
        "grpSp" => Some("nvGrpSpPr"),
        "cxnSp" => Some("nvCxnSpPr"),
        "graphicFrame" => Some("nvGraphicFramePr"),
        _ => None,
    }
}

fn patch_base(element: &mut Element, old: &ShapeBase, new: &ShapeBase) {
    if let Some(name) = properties_name(element)
        && let Some(properties) = element.child_mut(name).and_then(|n| n.child_mut("cNvPr"))
    {
        properties.set_attr("name", &new.name);
        properties.remove_attr("descr");
        if let Some(alt) = &new.alt {
            properties.set_attr("descr", alt);
        }
        properties.remove_attr("hidden");
        if new.hidden == Some(true) {
            properties.set_attr("hidden", "1");
        }
    }
    if old.geometry != new.geometry
        && let Some(geometry) = &new.geometry
    {
        write_xfrm(element, geometry);
    }
}

fn patch_shape(
    writer: &mut Writer<'_>,
    element: &Element,
    old: &Shape,
    new: &Shape,
) -> Result<Element> {
    let mut element = element.clone();
    match (old, new) {
        (
            Shape::Text {
                base: ob,
                fill: of,
                line: ol,
                text: ot,
                preset: op,
                shadow: osh,
                ..
            },
            Shape::Text {
                base: nb,
                fill: nf,
                line: nl,
                text: nt,
                preset: np,
                shadow: nsh,
                ..
            },
        ) => {
            patch_base(&mut element, ob, nb);
            patch_text_shape(writer, &mut element, (of, ol, ot, op), (nf, nl, nt, np))?;
            if osh != nsh
                && let Some(properties) = element.child_mut("spPr")
            {
                super::shape_effects::set_shadow(properties, *nsh == Some(true));
            }
        }
        (
            Shape::Image {
                base: ob,
                crop: oc,
                line: ol,
                src: os,
            },
            Shape::Image {
                base: nb,
                crop: nc,
                line: nl,
                src: ns,
            },
        ) => {
            patch_base(&mut element, ob, nb);
            patch_image(writer, &mut element, (oc, ol, os), (nc, nl, ns))?;
        }
        _ => patch_other(writer, &mut element, old, new)?,
    }
    Ok(element)
}

fn patch_other(
    writer: &mut Writer<'_>,
    element: &mut Element,
    old: &Shape,
    new: &Shape,
) -> Result<()> {
    match (old, new) {
        (
            Shape::Table { base: ob, .. },
            Shape::Table {
                base: nb,
                columns,
                column_ids,
                rows,
            },
        ) => {
            patch_base(element, ob, nb);
            super::shape_table::patch_table(writer, element, old, (columns, column_ids), rows)
        }
        (Shape::Group { base: ob, .. }, Shape::Group { base: nb, children }) => {
            patch_base(element, ob, nb);
            patch_group(writer, element, children)
        }
        (
            Shape::Line {
                base: ob,
                line: ol,
                head: oh,
                tail: ot,
                start: os,
                end: oe,
            },
            Shape::Line {
                base: nb,
                line: nl,
                head: nh,
                tail: nt,
                start: ns,
                end: ne,
            },
        ) => {
            patch_base(element, ob, nb);
            if (os, oe) != (ns, ne) {
                let rotation = nb.geometry.as_ref().and_then(|g| g.rotation);
                write_xfrm(element, &line_geometry(*ns, *ne, rotation));
            }
            patch_connector(writer, element, (ol, oh, ot), (nl, nh, nt));
            Ok(())
        }
        (Shape::Opaque { base: ob, .. }, Shape::Opaque { base: nb, .. }) => {
            patch_base(element, ob, nb);
            Ok(())
        }
        _ => Err(OfficeError::Model("a shape cannot change its kind".into())),
    }
}

type TextParts<'a> = (
    &'a Option<Fill>,
    &'a Option<Line>,
    &'a TextBody,
    &'a Option<String>,
);

fn patch_text_shape(
    writer: &mut Writer<'_>,
    element: &mut Element,
    old: TextParts<'_>,
    new: TextParts<'_>,
) -> Result<()> {
    let (old_fill, old_line, old_text, old_preset) = old;
    let (new_fill, new_line, new_text, new_preset) = new;
    if old_preset != new_preset
        && let (Some(properties), Some(preset)) = (element.child_mut("spPr"), new_preset)
    {
        set_preset(properties, preset);
    }
    if old_fill != new_fill
        && let (Some(properties), Some(fill)) = (element.child_mut("spPr"), new_fill)
        && let Some(replacement) = fill_element(fill, writer.opaques, &writer.limits)
    {
        replace_fill(properties, replacement);
    }
    if old_line != new_line
        && let Some(properties) = element.child_mut("spPr")
    {
        patch_line(properties, new_line.as_ref());
    }
    if old_text != new_text {
        replace_body(writer, element, old_text, new_text);
    }
    Ok(())
}

pub(super) fn replace_body(
    writer: &mut Writer<'_>,
    element: &mut Element,
    old: &TextBody,
    new: &TextBody,
) {
    let rels = &mut writer.rels;
    let mut links = |target: &str| rels.external_id(target, HYPERLINK_REL);
    let base = element.child("txBody").cloned();
    let body = emit_body("p:txBody", base.as_ref().map(|b| (b, old)), new, &mut links);
    element.remove_child("txBody");
    element.push(body);
}

pub(super) fn set_preset(properties: &mut Element, preset: &str) {
    if properties.child("prstGeom").is_none() {
        let at = properties
            .children
            .iter()
            .rposition(|n| matches!(n, Node::Element(e) if e.local_name() == "xfrm"))
            .map_or(0, |i| i + 1);
        let mut geometry = Element::new("a:prstGeom");
        geometry.push(Element::new("a:avLst"));
        properties.children.insert(at, Node::Element(geometry));
        properties.remove_child("custGeom");
    }
    if let Some(geometry) = properties.child_mut("prstGeom") {
        geometry.set_attr("prst", preset);
    }
}

pub fn patch_line(properties: &mut Element, line: Option<&Line>) {
    let Some(line) = line else { return };
    if properties.child("ln").is_none() {
        let at = properties
            .children
            .iter()
            .rposition(|n| matches!(n, Node::Element(e) if matches!(e.local_name(), "xfrm" | "custGeom" | "prstGeom" | "noFill" | "solidFill" | "gradFill" | "blipFill" | "pattFill" | "grpFill")))
            .map_or(0, |i| i + 1);
        properties
            .children
            .insert(at, Node::Element(Element::new("a:ln")));
    }
    let Some(ln) = properties.child_mut("ln") else {
        return;
    };
    ln.remove_attr("w");
    if let Some(width) = line.width {
        ln.set_attr("w", &format!("{}", (width * EMU_PER_POINT).round() as i64));
    }
    if let Some(color) = &line.color {
        for name in ["noFill", "solidFill", "gradFill", "pattFill"] {
            ln.remove_child(name);
        }
        ln.children
            .insert(0, Node::Element(solid_fill_element(color, None)));
    }
    ln.remove_child("prstDash");
    if let Some(dash) = &line.dash {
        let mut element = Element::new("a:prstDash");
        element.set_attr("val", dash);
        let at = ln.children.iter().position(|n| matches!(n, Node::Element(e) if matches!(e.local_name(), "round" | "bevel" | "miter" | "headEnd" | "tailEnd"))).unwrap_or(ln.children.len());
        ln.children.insert(at, Node::Element(element));
    }
}

pub(super) fn patch_connector(
    _: &mut Writer<'_>,
    element: &mut Element,
    old: ConnectorEnds<'_>,
    new: ConnectorEnds<'_>,
) {
    let Some(properties) = element.child_mut("spPr") else {
        return;
    };
    if old.0 != new.0 {
        patch_line(properties, new.0.as_ref());
    }
    if old.1 == new.1 && old.2 == new.2 {
        return;
    }
    if properties.child("ln").is_none() {
        properties.push(Element::new("a:ln"));
    }
    if let Some(ln) = properties.child_mut("ln") {
        for (name, value) in [("headEnd", new.1), ("tailEnd", new.2)] {
            ln.remove_child(name);
            if let Some(kind) = value {
                let mut end = Element::new(&format!("a:{name}"));
                end.set_attr("type", kind);
                ln.push(end);
            }
        }
    }
}

type ConnectorEnds<'a> = (&'a Option<Line>, &'a Option<String>, &'a Option<String>);

type ImageParts<'a> = (&'a Option<crate::model::Crop>, &'a Option<Line>, &'a String);

fn patch_image(
    writer: &mut Writer<'_>,
    element: &mut Element,
    old: ImageParts<'_>,
    new: ImageParts<'_>,
) -> Result<()> {
    if old.2 != new.2 {
        let id = writer.image_rel(new.2)?;
        if let Some(blip) = element
            .child_mut("blipFill")
            .and_then(|f| f.child_mut("blip"))
        {
            blip.set_attr("r:embed", &id);
        }
    }
    if old.0 != new.0
        && let Some(fill) = element.child_mut("blipFill")
    {
        fill.remove_child("srcRect");
        if let Some(crop) = new.0 {
            let mut rect = Element::new("a:srcRect");
            for (key, value) in [("l", crop.l), ("t", crop.t), ("r", crop.r), ("b", crop.b)] {
                if value != 0.0 {
                    rect.set_attr(key, &format!("{}", (value * 100_000.0).round() as i64));
                }
            }
            fill.children
                .insert(1.min(fill.children.len()), Node::Element(rect));
        }
    }
    if old.1 != new.1
        && let Some(properties) = element.child_mut("spPr")
    {
        patch_line(properties, new.1.as_ref());
    }
    Ok(())
}

fn patch_group(writer: &mut Writer<'_>, element: &mut Element, new: &[Shape]) -> Result<()> {
    let first = element
        .children
        .iter()
        .position(|n| matches!(n, Node::Element(e) if super::shapes::is_shape(e)))
        .unwrap_or(element.children.len());
    let last = element
        .children
        .iter()
        .rposition(|n| matches!(n, Node::Element(e) if super::shapes::is_shape(e)))
        .map_or(first, |i| i + 1);
    let tail = element.children.split_off(last.max(first));
    element.children.truncate(first);
    for shape in new {
        let built = emit_shape(writer, shape)?;
        element.push(built);
    }
    element.children.extend(tail);
    Ok(())
}
