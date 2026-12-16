use super::deck::{Deck, SlideBase};
use super::text_write::emit_body;
use super::writer::{HYPERLINK_REL, NS, relative_to};
use crate::content_types::ensure_override;
use crate::error::{OfficeError, Result};
use crate::model::{SlideRun, TextBody};
use crate::package::Package;
use crate::rels::{Rels, resolve_target};
use crate::xml::{Element, Node, parse_xml, to_xml};

const NOTES_REL: &str =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide";
const MASTER_REL: &str =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster";
const SLIDE_REL: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide";
const THEME_REL: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme";
const TYPE_BASE: &str = "application/vnd.openxmlformats-officedocument.";

pub fn has_text(body: &TextBody) -> bool {
    body.paragraphs
        .iter()
        .flat_map(|p| &p.runs)
        .any(|run| match run {
            SlideRun::Text { text, .. } => !text.is_empty(),
            SlideRun::Field { .. } | SlideRun::Break => false,
        })
}

const FURNITURE: [&str; 5] = ["sldImg", "sldNum", "hdr", "ftr", "dt"];

fn placeholder_kind(shape: &Element) -> Option<&str> {
    shape
        .child("nvSpPr")?
        .child("nvPr")?
        .child("ph")?
        .attr("type")
}

pub fn notes_index(tree: &Element) -> Option<usize> {
    let candidates: Vec<(usize, &Element)> = tree
        .children
        .iter()
        .enumerate()
        .filter_map(|(i, n)| match n {
            Node::Element(e) if e.local_name() == "sp" && e.child("txBody").is_some() => {
                Some((i, e))
            }
            _ => None,
        })
        .collect();
    candidates
        .iter()
        .find(|(_, e)| placeholder_kind(e) == Some("body"))
        .or_else(|| {
            candidates
                .iter()
                .find(|(_, e)| placeholder_kind(e).is_none_or(|k| !FURNITURE.contains(&k)))
        })
        .map(|(i, _)| *i)
}

fn new_body_shape(body: Element) -> Element {
    let mut shape = Element::new("p:sp");
    let mut properties = Element::new("p:nvSpPr");
    let mut id = Element::new("p:cNvPr");
    id.set_attr("id", "3");
    id.set_attr("name", "Notes Placeholder 2");
    properties.push(id);
    let mut shape_properties = Element::new("p:cNvSpPr");
    shape_properties.push(Element::new("a:spLocks"));
    if let Some(locks) = shape_properties.child_mut("spLocks") {
        locks.set_attr("noGrp", "1");
    }
    properties.push(shape_properties);
    let mut nv = Element::new("p:nvPr");
    let mut ph = Element::new("p:ph");
    ph.set_attr("type", "body");
    ph.set_attr("idx", "1");
    nv.push(ph);
    properties.push(nv);
    shape.push(properties);
    shape.push(Element::new("p:spPr"));
    shape.push(body);
    shape
}

pub fn patch_existing(
    package: &mut Package,
    deck: &Deck,
    base: &SlideBase,
    old: Option<&TextBody>,
    new: &TextBody,
) -> Result<()> {
    let Some(part) = &base.notes_part else {
        return Ok(());
    };
    let mut rels = Rels::read(package, part, &deck.limits)?;
    let mut root = parse_xml(&package.read_text(part)?, &deck.limits)?;
    let Some(tree) = root.child_mut("cSld").and_then(|c| c.child_mut("spTree")) else {
        return Ok(());
    };
    let index = notes_index(tree);
    let mut links = |target: &str| rels.external_id(target, HYPERLINK_REL);
    match index {
        Some(at) => {
            let Node::Element(shape) = &mut tree.children[at] else {
                return Ok(());
            };
            let base_body = shape.child("txBody").cloned();
            let fallback = TextBody::default();
            let body = emit_body(
                "p:txBody",
                base_body.as_ref().map(|b| (b, old.unwrap_or(&fallback))),
                new,
                &mut links,
            );
            shape.remove_child("txBody");
            shape.push(body);
        }
        None => {
            let body = emit_body("p:txBody", None, new, &mut links);
            tree.push(new_body_shape(body));
        }
    }
    package.set(part, to_xml(&root).into_bytes())?;
    rels.store(package, part)
}

fn free_name(package: &Package, directory: &str, stem: &str) -> String {
    let mut number = 1;
    while package.contains(&format!("{directory}/{stem}{number}.xml")) {
        number += 1;
    }
    format!("{directory}/{stem}{number}.xml")
}

fn notes_master(package: &mut Package, deck: &mut Deck) -> Result<String> {
    if let Some(rel) = deck.rels.first_of("notesMaster") {
        return Ok(resolve_target(&deck.part, &rel.target));
    }
    let part = free_name(package, "ppt/notesMasters", "notesMaster");
    let theme_source = deck
        .rels
        .items
        .iter()
        .find(|rel| rel.kind_is("theme"))
        .map(|rel| resolve_target(&deck.part, &rel.target))
        .ok_or_else(|| OfficeError::Missing("theme".into()))?;
    let theme_part = free_name(package, "ppt/theme", "theme");
    let theme = package.read(&theme_source)?;
    package.set(&theme_part, theme)?;
    ensure_override(package, &theme_part, &format!("{TYPE_BASE}theme+xml"))?;
    package.set(&part, master_xml().into_bytes())?;
    ensure_override(
        package,
        &part,
        &format!("{TYPE_BASE}presentationml.notesMaster+xml"),
    )?;
    let mut rels = Rels::default();
    rels.internal_id(THEME_REL, &relative_to(&part, &theme_part));
    rels.store(package, &part)?;
    let id = deck
        .rels
        .internal_id(MASTER_REL, &relative_to(&deck.part, &part));
    add_master_id(deck, &id);
    Ok(part)
}

fn add_master_id(deck: &mut Deck, rel_id: &str) {
    let mut list = Element::new("p:notesMasterIdLst");
    let mut entry = Element::new("p:notesMasterId");
    entry.set_attr("r:id", rel_id);
    list.push(entry);
    let at = deck
        .root
        .children
        .iter()
        .position(|n| matches!(n, Node::Element(e) if matches!(e.local_name(), "handoutMasterIdLst" | "sldIdLst" | "sldSz")))
        .unwrap_or(deck.root.children.len());
    deck.root.children.insert(at, Node::Element(list));
}

fn master_xml() -> String {
    let placeholder = |id: u32,
                       name: &str,
                       kind: &str,
                       idx: &str,
                       x: i64,
                       y: i64,
                       cx: i64,
                       cy: i64| {
        format!(
            "<p:sp><p:nvSpPr><p:cNvPr id=\"{id}\" name=\"{name}\"/><p:cNvSpPr><a:spLocks noGrp=\"1\"/></p:cNvSpPr><p:nvPr><p:ph type=\"{kind}\"{idx}/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x=\"{x}\" y=\"{y}\"/><a:ext cx=\"{cx}\" cy=\"{cy}\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></p:spPr></p:sp>"
        )
    };
    let image = placeholder(
        2,
        "Slide Image Placeholder 1",
        "sldImg",
        " idx=\"2\"",
        685_800,
        1_143_000,
        5_486_400,
        3_086_100,
    );
    let body = placeholder(
        3,
        "Notes Placeholder 2",
        "body",
        " sz=\"quarter\" idx=\"3\"",
        685_800,
        4_400_550,
        5_486_400,
        3_600_450,
    );
    format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<p:notesMaster {NS}><p:cSld><p:bg><p:bgRef idx=\"1001\"><a:schemeClr val=\"bg1\"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/><a:chOff x=\"0\" y=\"0\"/><a:chExt cx=\"0\" cy=\"0\"/></a:xfrm></p:grpSpPr>{image}{body}</p:spTree></p:cSld><p:clrMap bg1=\"lt1\" tx1=\"dk1\" bg2=\"lt2\" tx2=\"dk2\" accent1=\"accent1\" accent2=\"accent2\" accent3=\"accent3\" accent4=\"accent4\" accent5=\"accent5\" accent6=\"accent6\" hlink=\"hlink\" folHlink=\"folHlink\"/></p:notesMaster>"
    )
}

pub fn create(
    package: &mut Package,
    deck: &mut Deck,
    slide_part: &str,
    slide_rels: &mut Rels,
    notes: &TextBody,
) -> Result<()> {
    let master = notes_master(package, deck)?;
    let part = free_name(package, "ppt/notesSlides", "notesSlide");
    let mut rels = Rels::default();
    rels.internal_id(MASTER_REL, &relative_to(&part, &master));
    rels.internal_id(SLIDE_REL, &relative_to(&part, slide_part));
    let mut links = |target: &str| rels.external_id(target, HYPERLINK_REL);
    let body = emit_body("p:txBody", None, notes, &mut links);
    let image = "<p:sp><p:nvSpPr><p:cNvPr id=\"2\" name=\"Slide Image Placeholder 1\"/><p:cNvSpPr><a:spLocks noGrp=\"1\" noRot=\"1\" noChangeAspect=\"1\"/></p:cNvSpPr><p:nvPr><p:ph type=\"sldImg\"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp>";
    let xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<p:notes {NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/><a:chOff x=\"0\" y=\"0\"/><a:chExt cx=\"0\" cy=\"0\"/></a:xfrm></p:grpSpPr>{image}<p:sp><p:nvSpPr><p:cNvPr id=\"3\" name=\"Notes Placeholder 2\"/><p:cNvSpPr><a:spLocks noGrp=\"1\"/></p:cNvSpPr><p:nvPr><p:ph type=\"body\" idx=\"1\"/></p:nvPr></p:nvSpPr><p:spPr/>{}</p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>",
        to_xml(&body)
    );
    package.set(&part, xml.into_bytes())?;
    ensure_override(
        package,
        &part,
        &format!("{TYPE_BASE}presentationml.notesSlide+xml"),
    )?;
    rels.store(package, &part)?;
    slide_rels.internal_id(NOTES_REL, &relative_to(slide_part, &part));
    Ok(())
}
