use super::refs::{cell_name, parse_range};
use super::theme::Palette;
use crate::error::Result;
use crate::model::{CfRule, CfStyle, ConditionalFormat, Sheet};
use crate::xml::{Container, Element, escape_attr, local, parse_xml};

pub type Edit = (usize, usize, String);

#[derive(Default)]
pub struct Dxfs {
    pub existing: Vec<CfStyle>,
    pub added: Vec<CfStyle>,
}

impl Dxfs {
    pub fn read(root: &Element, palette: &Palette) -> Self {
        let existing = root
            .child("dxfs")
            .into_iter()
            .flat_map(Element::elements)
            .map(|dxf| dxf_style(dxf, palette))
            .collect();
        Self {
            existing,
            added: Vec::new(),
        }
    }

    pub fn id_of(&mut self, style: &CfStyle) -> usize {
        if let Some(position) = self
            .existing
            .iter()
            .chain(&self.added)
            .position(|known| known == style)
        {
            return position;
        }
        self.added.push(style.clone());
        self.existing.len() + self.added.len() - 1
    }

    pub fn style(&self, id: usize) -> Option<&CfStyle> {
        self.existing.get(id)
    }
}

fn dxf_style(dxf: &Element, palette: &Palette) -> CfStyle {
    let font = dxf.child("font");
    let bold = font
        .and_then(|f| f.child("b"))
        .map(|b| !matches!(b.attr("val"), Some("0" | "false")));
    let color = font
        .and_then(|f| f.child("color"))
        .and_then(|c| palette.resolve(c));
    let fill = dxf
        .child("fill")
        .and_then(|f| f.child("patternFill"))
        .and_then(|p| p.child("bgColor").or_else(|| p.child("fgColor")))
        .and_then(|c| palette.resolve(c));
    CfStyle { fill, color, bold }
}

fn argb(color: &str) -> String {
    format!("FF{}", color.trim_start_matches('#').to_ascii_uppercase())
}

pub fn dxf_xml(style: &CfStyle) -> String {
    let mut font = String::new();
    if style.bold == Some(true) {
        font.push_str("<b/>");
    }
    if let Some(color) = &style.color {
        font.push_str(&format!("<color rgb=\"{}\"/>", argb(color)));
    }
    let mut out = String::from("<dxf>");
    if !font.is_empty() {
        out.push_str(&format!("<font>{font}</font>"));
    }
    if let Some(fill) = &style.fill {
        out.push_str(&format!(
            "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"{0}\"/><bgColor rgb=\"{0}\"/></patternFill></fill>",
            argb(fill)
        ));
    }
    out.push_str("</dxf>");
    out
}

const SUPPORTED_OPERATORS: [&str; 8] = [
    "greaterThan",
    "greaterThanOrEqual",
    "lessThan",
    "lessThanOrEqual",
    "equal",
    "notEqual",
    "between",
    "notBetween",
];

fn rule_of(element: &Element, dxfs: &Dxfs) -> Option<CfRule> {
    let style = element
        .attr("dxfId")
        .and_then(|v| v.parse::<usize>().ok())
        .and_then(|id| dxfs.style(id))
        .cloned()
        .unwrap_or_default();
    let formulas: Vec<String> = element
        .elements()
        .filter(|f| f.local_name() == "formula")
        .map(Element::text)
        .collect();
    match element.attr("type")? {
        "cellIs" => {
            let operator = element.attr("operator")?;
            SUPPORTED_OPERATORS.contains(&operator).then(|| CfRule {
                kind: "cellIs".into(),
                operator: Some(operator.to_owned()),
                formulas,
                text: None,
                style,
            })
        }
        "containsText" => Some(CfRule {
            kind: "containsText".into(),
            operator: None,
            formulas: Vec::new(),
            text: Some(element.attr("text")?.to_owned()),
            style,
        }),
        "duplicateValues" => Some(CfRule {
            kind: "duplicateValues".into(),
            operator: None,
            formulas: Vec::new(),
            text: None,
            style,
        }),
        _ => None,
    }
}

fn block_of(element: &Element, dxfs: &Dxfs) -> Option<ConditionalFormat> {
    let rules: Option<Vec<CfRule>> = element
        .elements()
        .filter(|r| r.local_name() == "cfRule")
        .map(|r| rule_of(r, dxfs))
        .collect();
    let rules = rules.filter(|r| !r.is_empty())?;
    Some(ConditionalFormat {
        range: element.attr("sqref")?.to_owned(),
        rules,
    })
}

pub fn read_conditional_formats(top: &Element, dxfs: &Dxfs) -> Vec<ConditionalFormat> {
    top.elements()
        .filter(|e| e.local_name() == "conditionalFormatting")
        .filter_map(|e| block_of(e, dxfs))
        .collect()
}

fn rule_xml(rule: &CfRule, range: &str, dxf_id: usize, priority: usize) -> String {
    let head = format!("dxfId=\"{dxf_id}\" priority=\"{priority}\"");
    match rule.kind.as_str() {
        "containsText" => {
            let text = rule.text.clone().unwrap_or_default();
            let mut escaped = String::new();
            escape_attr(&text, &mut escaped);
            let corner = parse_range(range)
                .map(|((row, col), _)| cell_name(row, col))
                .unwrap_or_else(|| "A1".into());
            let quoted = text.replace('"', "\"\"");
            let mut formula = String::new();
            crate::xml::escape_text(
                &format!("NOT(ISERROR(SEARCH(\"{quoted}\",{corner})))"),
                &mut formula,
            );
            format!(
                "<cfRule type=\"containsText\" {head} operator=\"containsText\" text=\"{escaped}\"><formula>{formula}</formula></cfRule>"
            )
        }
        "duplicateValues" => format!("<cfRule type=\"duplicateValues\" {head}/>"),
        _ => {
            let operator = rule.operator.clone().unwrap_or_else(|| "equal".into());
            let formulas: String = rule
                .formulas
                .iter()
                .map(|f| {
                    let mut escaped = String::new();
                    crate::xml::escape_text(f, &mut escaped);
                    format!("<formula>{escaped}</formula>")
                })
                .collect();
            format!("<cfRule type=\"cellIs\" {head} operator=\"{operator}\">{formulas}</cfRule>")
        }
    }
}

fn formatting_xml(format: &ConditionalFormat, dxfs: &mut Dxfs, priority: &mut usize) -> String {
    let mut rules = String::new();
    for rule in &format.rules {
        let id = dxfs.id_of(&rule.style);
        *priority += 1;
        rules.push_str(&rule_xml(rule, &format.range, id, *priority));
    }
    let mut range = String::new();
    escape_attr(&format.range, &mut range);
    format!("<conditionalFormatting sqref=\"{range}\">{rules}</conditionalFormatting>")
}

pub fn conditional_edits(
    xml: &str,
    root: &Container,
    base: &Sheet,
    new: &Sheet,
    dxfs: &mut Dxfs,
    insertion: usize,
    limits: &crate::limits::Limits,
) -> Result<Vec<Edit>> {
    if base.conditional_formats == new.conditional_formats {
        return Ok(Vec::new());
    }
    let mut edits = Vec::new();
    let mut kept_priority = 0usize;
    for span in root
        .children
        .iter()
        .filter(|s| local(&s.name) == "conditionalFormatting")
    {
        let element = parse_xml(span.slice(xml), limits)?;
        if block_of(&element, dxfs).is_some() {
            edits.push((span.start, span.end, String::new()));
        } else {
            for rule in element.elements() {
                let priority = rule
                    .attr("priority")
                    .and_then(|p| p.parse::<usize>().ok())
                    .unwrap_or(0);
                kept_priority = kept_priority.max(priority);
            }
        }
    }
    let mut priority = kept_priority;
    let text: String = new
        .conditional_formats
        .iter()
        .map(|format| formatting_xml(format, dxfs, &mut priority))
        .collect();
    if !text.is_empty() {
        edits.push((insertion, insertion, text));
    }
    Ok(edits)
}

pub fn dxfs_part(xml: &str, dxfs: &Dxfs) -> Result<Option<String>> {
    if dxfs.added.is_empty() {
        return Ok(None);
    }
    let pieces: String = dxfs.added.iter().map(dxf_xml).collect();
    let total = dxfs.existing.len() + dxfs.added.len();
    let sheet = crate::xml::container(xml, &["styleSheet"])?;
    if let Ok(found) = crate::xml::container(xml, &["styleSheet", "dxfs"]) {
        {
            let inner = if found.empty {
                String::new()
            } else {
                xml[found.content_start..found.content_end].to_owned()
            };
            let end = if found.empty {
                found.content_end
            } else {
                found.content_end + format!("</{}>", found.name).len()
            };
            return Ok(Some(format!(
                "{}<dxfs count=\"{total}\">{inner}{pieces}</dxfs>{}",
                &xml[..found.tag_start],
                &xml[end..]
            )));
        }
    }
    let at = sheet
        .children
        .iter()
        .find(|s| matches!(local(&s.name), "tableStyles" | "colors" | "extLst"))
        .map_or(sheet.content_end, |s| s.start);
    Ok(Some(format!(
        "{}<dxfs count=\"{total}\">{pieces}</dxfs>{}",
        &xml[..at],
        &xml[at..]
    )))
}
