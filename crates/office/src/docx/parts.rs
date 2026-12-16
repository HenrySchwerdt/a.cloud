use super::block::import_blocks;
use super::ctx::Ctx;
use super::nodes::node;
use crate::error::Result;
use crate::model::{DocComment, HeaderFooter, Margins, MediaRef, PageSetup};
use crate::package::Package;
use crate::rels::resolve_target;
use crate::xml::{Element, parse_xml};

pub fn page_setup(section: Option<&Element>) -> PageSetup {
    let twips = |value: Option<&str>, fallback: f64| {
        value
            .and_then(|v| v.parse::<f64>().ok())
            .unwrap_or(fallback)
            / 20.0
    };
    let size = section.and_then(|s| s.child("pgSz"));
    let margin = section.and_then(|s| s.child("pgMar"));
    let get = |element: Option<&Element>, key: &str, fallback: f64| {
        twips(element.and_then(|e| e.attr(key)), fallback)
    };
    PageSetup {
        width: get(size, "w", 12240.0),
        height: get(size, "h", 15840.0),
        margin: Margins {
            top: get(margin, "top", 1440.0),
            right: get(margin, "right", 1440.0),
            bottom: get(margin, "bottom", 1440.0),
            left: get(margin, "left", 1440.0),
        },
        landscape: size.and_then(|s| s.attr("orient")) == Some("landscape"),
    }
}

pub struct HeaderPart {
    pub model: HeaderFooter,
    pub part: String,
}

pub fn read_headers(
    package: &mut Package,
    section: Option<&Element>,
    ctx: &mut Ctx,
) -> Result<Vec<HeaderPart>> {
    let mut out: Vec<HeaderPart> = Vec::new();
    let references: Vec<(String, String, String)> = section
        .into_iter()
        .flat_map(Element::elements)
        .filter(|e| matches!(e.local_name(), "headerReference" | "footerReference"))
        .filter_map(|e| {
            let variant = match e.attr("type").unwrap_or("default") {
                "first" => "first",
                "even" => "even",
                _ => "default",
            };
            Some((
                e.local_name().trim_end_matches("Reference").to_owned(),
                variant.to_owned(),
                e.attr("id")?.to_owned(),
            ))
        })
        .collect();
    for (kind, variant, rel_id) in references {
        if out.iter().any(|item| item.model.id == rel_id) {
            continue;
        }
        let Some(rel) = ctx.rels.find(&rel_id).cloned() else {
            continue;
        };
        let part = resolve_target(&ctx.part, &rel.target);
        if !package.contains(&part) {
            continue;
        }
        let root = parse_xml(&package.read_text(&part)?, &ctx.limits)?;
        let elements: Vec<&Element> = root.elements().collect();
        let saved = ctx.enter(package, &part)?;
        let blocks = import_blocks(&elements, &format!("h{rel_id}"), ctx);
        ctx.leave(package, saved)?;
        let mut doc = node("doc");
        doc.content = Some(blocks);
        out.push(HeaderPart {
            model: HeaderFooter {
                id: rel_id,
                kind,
                variant,
                doc,
            },
            part,
        });
    }
    Ok(out)
}

pub fn read_comments(package: &mut Package, ctx: &mut Ctx) -> Result<Vec<DocComment>> {
    let Some(rel) = ctx.rels.first_of("comments").cloned() else {
        return Ok(Vec::new());
    };
    let part = resolve_target(&ctx.part, &rel.target);
    if !package.contains(&part) {
        return Ok(Vec::new());
    }
    let root = parse_xml(&package.read_text(&part)?, &ctx.limits)?;
    let saved = ctx.enter(package, &part)?;
    let mut out = Vec::new();
    for comment in root.elements().filter(|e| e.local_name() == "comment") {
        let id = comment.attr("id").unwrap_or_default().to_owned();
        let elements: Vec<&Element> = comment.elements().collect();
        let mut doc = node("doc");
        doc.content = Some(import_blocks(&elements, &format!("c{id}"), ctx));
        out.push(DocComment {
            id,
            author: comment.attr("author").unwrap_or_default().to_owned(),
            date: comment.attr("date").map(str::to_owned),
            doc,
        });
    }
    ctx.leave(package, saved)?;
    Ok(out)
}

pub fn media_list(package: &Package) -> Vec<MediaRef> {
    package
        .names()
        .into_iter()
        .filter(|name| name.starts_with("word/media/"))
        .filter(|name| super::image::RASTER.contains(&super::image::extension(name).as_str()))
        .map(|part| MediaRef {
            mime: super::image::mime_of(&part).to_owned(),
            part,
            size: 0,
        })
        .collect()
}
