use super::chart_xml::{NS_A, NS_R, anchor_xml, chart_xml};
use super::view::replace_or_insert;
use crate::content_types::{ensure_override, remove_override};
use crate::error::{OfficeError, Result};
use crate::limits::Limits;
use crate::model::Chart;
use crate::package::Package;
use crate::rels::{Rel, Rels, resolve_target};
use crate::xml::{container, escape_attr, splice};

const NS_XDR: &str = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing";
const REL_DRAWING: &str =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing";
const REL_CHART: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart";
const TYPE_DRAWING: &str = "application/vnd.openxmlformats-officedocument.drawing+xml";
const TYPE_CHART: &str = "application/vnd.openxmlformats-officedocument.drawingml.chart+xml";

type Edit = (usize, usize, String);

fn free_part(package: &Package, directory: &str, stem: &str) -> String {
    let mut n = 1;
    while package.contains(&format!("{directory}/{stem}{n}.xml")) {
        n += 1;
    }
    format!("{directory}/{stem}{n}.xml")
}

struct Drawing {
    part: String,
    xml: String,
    rels: Rels,
    created: bool,
}

fn open_drawing(
    package: &mut Package,
    sheet_rels: &mut Rels,
    sheet_part: &str,
    limits: &Limits,
) -> Result<Drawing> {
    if let Some(rel) = sheet_rels.first_of("drawing") {
        let part = resolve_target(sheet_part, &rel.target);
        if package.contains(&part) {
            let xml = package.read_text(&part)?;
            if !xml.contains(&format!("xmlns:xdr=\"{NS_XDR}\""))
                || !xml.contains(&format!("xmlns:a=\"{NS_A}\""))
            {
                return Err(OfficeError::Model(
                    "this drawing uses other namespace prefixes".into(),
                ));
            }
            let rels = Rels::read(package, &part, limits)?;
            return Ok(Drawing {
                part,
                xml,
                rels,
                created: false,
            });
        }
    }
    let part = free_part(package, "xl/drawings", "drawing");
    let file = part.rsplit('/').next().unwrap_or_default();
    sheet_rels.internal_id(REL_DRAWING, &format!("../drawings/{file}"));
    let xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<xdr:wsDr xmlns:xdr=\"{NS_XDR}\" xmlns:a=\"{NS_A}\"></xdr:wsDr>"
    );
    Ok(Drawing {
        part,
        xml,
        rels: Rels::default(),
        created: true,
    })
}

fn anchor_spans(xml: &str) -> Result<Vec<(usize, usize, String)>> {
    let root = container(xml, &["wsDr"])?;
    Ok(root
        .children
        .iter()
        .map(|s| (s.start, s.end, s.slice(xml).to_owned()))
        .collect())
}

fn rel_of(drawing: &Drawing, chart: &Chart) -> Option<Rel> {
    drawing
        .rels
        .items
        .iter()
        .find(|r| resolve_target(&drawing.part, &r.target) == chart.id)
        .cloned()
}

fn anchors_of(spans: &[Edit], rel_id: &str, replacement: &str) -> Vec<Edit> {
    spans
        .iter()
        .filter(|(_, _, text)| text.contains(&format!("r:id=\"{rel_id}\"")))
        .map(|(start, end, _)| (*start, *end, replacement.to_owned()))
        .collect()
}

fn remove_chart(
    package: &mut Package,
    drawing: &mut Drawing,
    spans: &[Edit],
    chart: &Chart,
    limits: &Limits,
) -> Result<Vec<Edit>> {
    let Some(rel) = rel_of(drawing, chart) else {
        return Ok(Vec::new());
    };
    drawing.rels.items.retain(|r| r.id != rel.id);
    drawing.rels.changed = true;
    drop_chart_part(package, &chart.id, limits)?;
    Ok(anchors_of(spans, &rel.id, ""))
}

fn sync_chart(
    package: &mut Package,
    drawing: &mut Drawing,
    spans: &[Edit],
    (index, chart, old): (usize, &Chart, Option<&Chart>),
) -> Result<(Vec<Edit>, String)> {
    match (rel_of(drawing, chart), old) {
        (Some(_), Some(old)) if old == chart => Ok((Vec::new(), String::new())),
        (Some(rel), Some(_)) => {
            package.set(&chart.id, chart_xml(chart).into_bytes())?;
            Ok((
                anchors_of(spans, &rel.id, &anchor_xml(chart, &rel.id, index)),
                String::new(),
            ))
        }
        _ => {
            let part = free_part(package, "xl/charts", "chart");
            package.set(&part, chart_xml(chart).into_bytes())?;
            ensure_override(package, &part, TYPE_CHART)?;
            let file = part.rsplit('/').next().unwrap_or_default().to_owned();
            let rel_id = drawing
                .rels
                .internal_id(REL_CHART, &format!("../charts/{file}"));
            Ok((Vec::new(), anchor_xml(chart, &rel_id, index)))
        }
    }
}

fn drawing_text(drawing: &Drawing, mut edits: Vec<Edit>, added: String) -> Result<String> {
    if drawing.created {
        return Ok(drawing
            .xml
            .replace("</xdr:wsDr>", &format!("{added}</xdr:wsDr>")));
    }
    let root = container(&drawing.xml, &["wsDr"])?;
    if !added.is_empty() {
        edits.push((root.content_end, root.content_end, added));
    }
    Ok(splice(&drawing.xml, &mut edits))
}

pub fn write_charts(
    package: &mut Package,
    sheet_part: &str,
    sheet_xml: String,
    base: &[Chart],
    new: &[Chart],
    limits: &Limits,
) -> Result<String> {
    if base == new {
        return Ok(sheet_xml);
    }
    let mut sheet_rels = Rels::read(package, sheet_part, limits)?;
    let mut drawing = open_drawing(package, &mut sheet_rels, sheet_part, limits)?;
    let spans = if drawing.created {
        Vec::new()
    } else {
        anchor_spans(&drawing.xml)?
    };
    let mut edits: Vec<Edit> = Vec::new();
    for chart in base.iter().filter(|b| !new.iter().any(|n| n.id == b.id)) {
        edits.extend(remove_chart(package, &mut drawing, &spans, chart, limits)?);
    }
    let mut added = String::new();
    for (index, chart) in new.iter().enumerate() {
        let old = base.iter().find(|b| b.id == chart.id);
        let (more, anchor) = sync_chart(package, &mut drawing, &spans, (index, chart, old))?;
        edits.extend(more);
        added.push_str(&anchor);
    }
    let xml = drawing_text(&drawing, edits, added)?;
    package.set(&drawing.part, xml.into_bytes())?;
    if drawing.created {
        ensure_override(package, &drawing.part, TYPE_DRAWING)?;
    }
    drawing.rels.store(package, &drawing.part)?;
    sheet_rels.store(package, sheet_part)?;
    drawing_reference(sheet_xml, &sheet_rels)
}

fn drop_chart_part(package: &mut Package, part: &str, limits: &Limits) -> Result<()> {
    let rels = Rels::read(package, part, limits)?;
    for rel in &rels.items {
        let target = resolve_target(part, &rel.target);
        if !rel.external && package.contains(&target) {
            package.remove(&target);
            remove_override(package, &target)?;
        }
    }
    package.remove(&crate::rels::rels_name(part));
    package.remove(part);
    remove_override(package, part)
}

fn drawing_reference(xml: String, sheet_rels: &Rels) -> Result<String> {
    let Some(rel) = sheet_rels.first_of("drawing") else {
        return Ok(xml);
    };
    if xml.contains("<drawing ") {
        return Ok(xml);
    }
    let mut id = String::new();
    escape_attr(&rel.id, &mut id);
    let root = container(&xml, &["worksheet"])?;
    let mut edits = Vec::new();
    edits.extend(replace_or_insert(
        &root,
        "drawing",
        Some(format!("<drawing xmlns:r=\"{NS_R}\" r:id=\"{id}\"/>")),
    ));
    Ok(splice(&xml, &mut edits))
}
