use super::color::{fill_element, replace_fill};
use super::geometry::{line_geometry, write_xfrm};
use super::shape_write::{
    emit_shape, patch_connector, patch_line, properties_name, replace_body, set_preset,
};
use super::shapes::base_of;
use super::writer::Writer;
use crate::error::{OfficeError, Result};
use crate::model::{Shape, TextBody};
use crate::xml::{Element, Node};

struct Head {
    number: u32,
    name: String,
    descr: String,
}

fn head_of(writer: &mut Writer<'_>, shape: &Shape) -> Head {
    let base = base_of(shape);
    let id = base
        .id
        .strip_prefix("sh")
        .and_then(|n| n.parse::<u32>().ok())
        .filter(|n| *n > 0);
    let number = id.unwrap_or_else(|| writer.fresh_id());
    writer.next_id = writer.next_id.max(number);
    let mut name = String::new();
    crate::xml::escape_attr(&base.name, &mut name);
    let mut alt = String::new();
    crate::xml::escape_attr(base.alt.as_deref().unwrap_or_default(), &mut alt);
    let descr = if alt.is_empty() {
        String::new()
    } else {
        format!(" descr=\"{alt}\"")
    };
    Head {
        number,
        name,
        descr,
    }
}

pub fn build_shape(writer: &mut Writer<'_>, shape: &Shape) -> Result<Element> {
    let head = head_of(writer, shape);
    let mut element = match shape {
        Shape::Text {
            placeholder,
            preset,
            text,
            ..
        } => build_text(writer, &head, placeholder.as_ref(), preset.as_deref(), text)?,
        Shape::Image { src, crop, .. } => build_image(writer, &head, src, crop.as_ref())?,
        Shape::Line {
            head: start_end,
            tail,
            ..
        } => build_line(writer, &head, start_end, tail)?,
        Shape::Group { children, .. } => build_group(writer, &head, children)?,
        Shape::Opaque { reference, .. } => build_opaque(writer, &head, reference)?,
        Shape::Table { columns, rows, .. } => {
            let frame = (head.number, head.name.as_str(), head.descr.as_str());
            super::shape_table::build_table(writer, frame, columns, rows)?
        }
    };
    finish_new(writer, &mut element, shape);
    Ok(element)
}

fn build_text(
    writer: &mut Writer<'_>,
    head: &Head,
    placeholder: Option<&crate::model::Placeholder>,
    preset: Option<&str>,
    text: &TextBody,
) -> Result<Element> {
    let ph = placeholder.map_or(String::new(), |p| {
        let idx = p.idx.map_or(String::new(), |i| format!(" idx=\"{i}\""));
        format!("<p:ph type=\"{}\"{idx}/>", p.kind)
    });
    let locks = if placeholder.is_some() {
        "<a:spLocks noGrp=\"1\"/>"
    } else {
        ""
    };
    let tx = if placeholder.is_none() && preset.is_none() {
        " txBox=\"1\""
    } else {
        ""
    };
    let Head {
        number,
        name,
        descr,
    } = head;
    let xml = format!(
        "<p:sp {NS_}><p:nvSpPr><p:cNvPr id=\"{number}\" name=\"{name}\"{descr}/><p:cNvSpPr{tx}>{locks}</p:cNvSpPr><p:nvPr>{ph}</p:nvPr></p:nvSpPr><p:spPr/></p:sp>",
        NS_ = super::writer::NS
    );
    let mut sp = writer.fragment(&xml)?;
    if let Some(preset) = preset
        && let Some(properties) = sp.child_mut("spPr")
    {
        set_preset(properties, preset);
    }
    replace_body(writer, &mut sp, &TextBody::default(), text);
    Ok(sp)
}

fn build_image(
    writer: &mut Writer<'_>,
    head: &Head,
    src: &str,
    crop: Option<&crate::model::Crop>,
) -> Result<Element> {
    let rel = writer.image_rel(src)?;
    let Head {
        number,
        name,
        descr,
    } = head;
    let xml = format!(
        "<p:pic {NS_}><p:nvPicPr><p:cNvPr id=\"{number}\" name=\"{name}\"{descr}/><p:cNvPicPr><a:picLocks noChangeAspect=\"1\"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed=\"{rel}\"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></p:spPr></p:pic>",
        NS_ = super::writer::NS
    );
    let mut pic = writer.fragment(&xml)?;
    if let Some(crop) = crop
        && let Some(fill) = pic.child_mut("blipFill")
    {
        let mut rect = Element::new("a:srcRect");
        for (key, value) in [("l", crop.l), ("t", crop.t), ("r", crop.r), ("b", crop.b)] {
            rect.set_attr(key, &format!("{}", (value * 100_000.0).round() as i64));
        }
        fill.children.insert(1, Node::Element(rect));
    }
    Ok(pic)
}

fn build_line(
    writer: &mut Writer<'_>,
    head: &Head,
    start_end: &Option<String>,
    tail: &Option<String>,
) -> Result<Element> {
    let Head {
        number,
        name,
        descr,
    } = head;
    let xml = format!(
        "<p:cxnSp {NS_}><p:nvCxnSpPr><p:cNvPr id=\"{number}\" name=\"{name}\"{descr}/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:prstGeom prst=\"line\"><a:avLst/></a:prstGeom><a:ln/></p:spPr></p:cxnSp>",
        NS_ = super::writer::NS
    );
    let mut line = writer.fragment(&xml)?;
    patch_connector(
        writer,
        &mut line,
        (&None, &None, &None),
        (&None, start_end, tail),
    );
    Ok(line)
}

fn build_group(writer: &mut Writer<'_>, head: &Head, children: &[Shape]) -> Result<Element> {
    let Head {
        number,
        name,
        descr,
    } = head;
    let xml = format!(
        "<p:grpSp {NS_}><p:nvGrpSpPr><p:cNvPr id=\"{number}\" name=\"{name}\"{descr}/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:grpSp>",
        NS_ = super::writer::NS
    );
    let mut group = writer.fragment(&xml)?;
    for child in children {
        let built = emit_shape(writer, child)?;
        group.push(built);
    }
    Ok(group)
}

fn build_opaque(writer: &mut Writer<'_>, head: &Head, reference: &str) -> Result<Element> {
    let xml = writer
        .opaques
        .get(reference)
        .ok_or_else(|| OfficeError::Model(format!("unknown opaque reference {reference}")))?;
    let mut copy = writer.fragment(xml)?;
    if let Some(name) = properties_name(&copy)
        && let Some(properties) = copy.child_mut(name).and_then(|n| n.child_mut("cNvPr"))
    {
        properties.set_attr("id", &head.number.to_string());
    }
    Ok(copy)
}

fn finish_new(writer: &mut Writer<'_>, element: &mut Element, shape: &Shape) {
    if let Some(geometry) = &base_of(shape).geometry {
        write_xfrm(element, geometry);
    }
    match shape {
        Shape::Text {
            fill, line, shadow, ..
        } => {
            if let Some(properties) = element.child_mut("spPr") {
                if let Some(fill) = fill
                    && let Some(replacement) = fill_element(fill, writer.opaques, &writer.limits)
                {
                    replace_fill(properties, replacement);
                }
                patch_line(properties, line.as_ref());
                if *shadow == Some(true) {
                    super::shape_effects::set_shadow(properties, true);
                }
            }
        }
        Shape::Line {
            start, end, line, ..
        } => {
            write_xfrm(element, &line_geometry(*start, *end, None));
            if let Some(properties) = element.child_mut("spPr") {
                patch_line(properties, line.as_ref());
            }
        }
        Shape::Group { base, .. } => {
            if let Some(geometry) = &base.geometry
                && let Some(xfrm) = element
                    .child_mut("grpSpPr")
                    .and_then(|p| p.child_mut("xfrm"))
            {
                for (name, x, y) in [
                    ("chOff", geometry.x, geometry.y),
                    ("chExt", geometry.cx, geometry.cy),
                ] {
                    let mut child = Element::new(&format!("a:{name}"));
                    let keys = if name == "chOff" {
                        ("x", "y")
                    } else {
                        ("cx", "cy")
                    };
                    child.set_attr(keys.0, &x.to_string());
                    child.set_attr(keys.1, &y.to_string());
                    xfrm.push(child);
                }
            }
        }
        _ => {}
    }
}
