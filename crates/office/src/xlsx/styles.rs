use std::collections::BTreeMap;

use super::theme::Palette;
use crate::error::{OfficeError, Result};
use crate::model::{BorderSide, CellAlign, CellBorder, CellFont, CellStyle};
use crate::xml::{Element, container, escape_attr};

const BUILTIN: [(u32, &str); 28] = [
    (1, "0"),
    (2, "0.00"),
    (3, "#,##0"),
    (4, "#,##0.00"),
    (9, "0%"),
    (10, "0.00%"),
    (11, "0.00E+00"),
    (12, "# ?/?"),
    (13, "# ??/??"),
    (14, "mm-dd-yy"),
    (15, "d-mmm-yy"),
    (16, "d-mmm"),
    (17, "mmm-yy"),
    (18, "h:mm AM/PM"),
    (19, "h:mm:ss AM/PM"),
    (20, "h:mm"),
    (21, "h:mm:ss"),
    (22, "m/d/yy h:mm"),
    (37, "#,##0 ;(#,##0)"),
    (38, "#,##0 ;[Red](#,##0)"),
    (39, "#,##0.00;(#,##0.00)"),
    (40, "#,##0.00;[Red](#,##0.00)"),
    (45, "mm:ss"),
    (46, "[h]:mm:ss"),
    (47, "mmss.0"),
    (48, "##0.0E+0"),
    (49, "@"),
    (0, "General"),
];

fn flag(element: Option<&Element>) -> Option<bool> {
    let element = element?;
    Some(!matches!(element.attr("val"), Some("0" | "false")))
}

fn font_of(element: &Element, palette: &Palette) -> CellFont {
    CellFont {
        name: element
            .child("name")
            .and_then(|e| e.attr("val"))
            .map(str::to_owned),
        size: element
            .child("sz")
            .and_then(|e| e.attr("val"))
            .and_then(|v| v.parse().ok()),
        bold: flag(element.child("b")),
        italic: flag(element.child("i")),
        underline: element.child("u").map(|u| u.attr("val") != Some("none")),
        strike: flag(element.child("strike")),
        color: element.child("color").and_then(|c| palette.resolve(c)),
    }
}

fn fill_of(element: &Element, palette: &Palette) -> Option<String> {
    let pattern = element.child("patternFill")?;
    if pattern.attr("patternType") != Some("solid") {
        return None;
    }
    pattern.child("fgColor").and_then(|c| palette.resolve(c))
}

fn side_of(element: Option<&Element>, palette: &Palette) -> Option<BorderSide> {
    let element = element?;
    let style = element.attr("style")?;
    Some(BorderSide {
        style: style.to_owned(),
        color: element.child("color").and_then(|c| palette.resolve(c)),
    })
}

fn border_of(element: &Element, palette: &Palette) -> Option<CellBorder> {
    let border = CellBorder {
        top: side_of(element.child("top"), palette),
        right: side_of(
            element.child("right").or_else(|| element.child("end")),
            palette,
        ),
        bottom: side_of(element.child("bottom"), palette),
        left: side_of(
            element.child("left").or_else(|| element.child("start")),
            palette,
        ),
    };
    (border != CellBorder::default()).then_some(border)
}

fn align_of(element: &Element) -> Option<CellAlign> {
    let align = element.child("alignment")?;
    let value = CellAlign {
        horizontal: align.attr("horizontal").map(str::to_owned),
        vertical: align.attr("vertical").map(str::to_owned),
        wrap: align.attr("wrapText").map(|v| matches!(v, "1" | "true")),
        indent: align.attr("indent").and_then(|v| v.parse().ok()),
    };
    (value != CellAlign::default()).then_some(value)
}

pub fn read_styles(root: &Element, palette: &Palette) -> Vec<CellStyle> {
    let formats: BTreeMap<u32, String> = root
        .child("numFmts")
        .into_iter()
        .flat_map(Element::elements)
        .filter_map(|f| {
            Some((
                f.attr("numFmtId")?.parse().ok()?,
                f.attr("formatCode")?.to_owned(),
            ))
        })
        .collect();
    let list = |name: &str| -> Vec<&Element> {
        root.child(name)
            .map(|c| c.elements().collect())
            .unwrap_or_default()
    };
    let fonts = list("fonts");
    let fills = list("fills");
    let borders = list("borders");
    let xfs = list("cellXfs");
    fn pick<'a>(items: &[&'a Element], xf: &Element, key: &str) -> Option<&'a Element> {
        xf.attr(key)
            .and_then(|v| v.parse::<usize>().ok())
            .and_then(|i| items.get(i).copied())
    }
    xfs.iter()
        .map(|xf| {
            let id = xf
                .attr("numFmtId")
                .and_then(|v| v.parse::<u32>().ok())
                .unwrap_or(0);
            let code = formats
                .get(&id)
                .cloned()
                .or_else(|| {
                    BUILTIN
                        .iter()
                        .find(|(n, _)| *n == id)
                        .map(|(_, c)| (*c).to_owned())
                })
                .filter(|code| code != "General");
            CellStyle {
                num_fmt: code,
                font: pick(&fonts, xf, "fontId").map(|f| font_of(f, palette)),
                fill: pick(&fills, xf, "fillId").and_then(|f| fill_of(f, palette)),
                border: pick(&borders, xf, "borderId").and_then(|b| border_of(b, palette)),
                align: align_of(xf),
            }
        })
        .collect()
}

fn argb(color: &str) -> String {
    format!("FF{}", color.trim_start_matches('#').to_ascii_uppercase())
}

fn font_xml(font: &CellFont) -> String {
    let mut out = String::from("<font>");
    if font.bold == Some(true) {
        out.push_str("<b/>");
    }
    if font.italic == Some(true) {
        out.push_str("<i/>");
    }
    if font.strike == Some(true) {
        out.push_str("<strike/>");
    }
    if font.underline == Some(true) {
        out.push_str("<u/>");
    }
    out.push_str(&format!("<sz val=\"{}\"/>", font.size.unwrap_or(11.0)));
    if let Some(color) = &font.color {
        out.push_str(&format!("<color rgb=\"{}\"/>", argb(color)));
    }
    let mut name = String::new();
    escape_attr(font.name.as_deref().unwrap_or("Calibri"), &mut name);
    out.push_str(&format!("<name val=\"{name}\"/></font>"));
    out
}

fn side_xml(tag: &str, side: Option<&BorderSide>) -> String {
    match side {
        None => format!("<{tag}/>"),
        Some(side) => {
            let color = side.color.as_deref().map_or_else(
                || "<color auto=\"1\"/>".to_owned(),
                |c| format!("<color rgb=\"{}\"/>", argb(c)),
            );
            format!("<{tag} style=\"{}\">{color}</{tag}>", side.style)
        }
    }
}

fn border_xml(border: &CellBorder) -> String {
    format!(
        "<border>{}{}{}{}<diagonal/></border>",
        side_xml("left", border.left.as_ref()),
        side_xml("right", border.right.as_ref()),
        side_xml("top", border.top.as_ref()),
        side_xml("bottom", border.bottom.as_ref())
    )
}

fn fill_xml(color: &str) -> String {
    format!(
        "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"{}\"/><bgColor indexed=\"64\"/></patternFill></fill>",
        argb(color)
    )
}

fn alignment_xml(align: &CellAlign) -> String {
    let mut out = String::from("<alignment");
    if let Some(v) = &align.horizontal {
        out.push_str(&format!(" horizontal=\"{v}\""));
    }
    if let Some(v) = &align.vertical {
        out.push_str(&format!(" vertical=\"{v}\""));
    }
    if align.wrap == Some(true) {
        out.push_str(" wrapText=\"1\"");
    }
    if let Some(v) = align.indent {
        out.push_str(&format!(" indent=\"{v}\""));
    }
    out.push_str("/>");
    out
}

fn count_of(root: &Element, name: &str) -> usize {
    root.child(name).map_or(0, |c| c.elements().count())
}

fn append(xml: &str, name: &str, pieces: &[String]) -> Result<String> {
    if pieces.is_empty() {
        return Ok(xml.to_owned());
    }
    let target = container(xml, &["styleSheet", name])?;
    let tag_start = xml[..target.content_start]
        .rfind(&format!("<{name}"))
        .unwrap_or(0);
    let tag = &xml[tag_start..target.content_start];
    let existing = target.children.len();
    let new_tag = set_count(tag, existing + pieces.len());
    Ok(format!(
        "{}{}{}{}{}",
        &xml[..tag_start],
        new_tag,
        &xml[target.content_start..target.content_end],
        pieces.concat(),
        &xml[target.content_end..]
    ))
}

fn set_count(tag: &str, count: usize) -> String {
    match tag.find("count=\"") {
        Some(start) => {
            let value_start = start + 7;
            let end = tag[value_start..]
                .find('"')
                .map_or(value_start, |e| value_start + e);
            format!("{}{}{}", &tag[..value_start], count, &tag[end..])
        }
        None => tag.replacen('>', &format!(" count=\"{count}\">"), 1),
    }
}

pub fn append_styles(
    xml: &str,
    root: &Element,
    existing: usize,
    added: &[CellStyle],
) -> Result<String> {
    if added.is_empty() {
        return Ok(xml.to_owned());
    }
    let (mut fonts, mut fills, mut borders, mut formats, mut xfs) =
        (Vec::new(), Vec::new(), Vec::new(), Vec::new(), Vec::new());
    let (font_base, fill_base, border_base) = (
        count_of(root, "fonts"),
        count_of(root, "fills"),
        count_of(root, "borders"),
    );
    let mut next_format = root
        .child("numFmts")
        .into_iter()
        .flat_map(Element::elements)
        .filter_map(|f| f.attr("numFmtId")?.parse::<u32>().ok())
        .max()
        .unwrap_or(163)
        .max(163)
        + 1;
    for style in added {
        let font_id = style.font.as_ref().map_or(0, |f| {
            fonts.push(font_xml(f));
            font_base + fonts.len() - 1
        });
        let fill_id = style.fill.as_ref().map_or(0, |f| {
            fills.push(fill_xml(f));
            fill_base + fills.len() - 1
        });
        let border_id = style.border.as_ref().map_or(0, |b| {
            borders.push(border_xml(b));
            border_base + borders.len() - 1
        });
        let format_id = match style.num_fmt.as_deref() {
            None => 0,
            Some(code) => match BUILTIN.iter().find(|(_, c)| *c == code) {
                Some((id, _)) => *id,
                None => {
                    let mut escaped = String::new();
                    escape_attr(code, &mut escaped);
                    formats.push(format!(
                        "<numFmt numFmtId=\"{next_format}\" formatCode=\"{escaped}\"/>"
                    ));
                    next_format += 1;
                    next_format - 1
                }
            },
        };
        let inner = style.align.as_ref().map(alignment_xml).unwrap_or_default();
        xfs.push(format!(
            "<xf numFmtId=\"{format_id}\" fontId=\"{font_id}\" fillId=\"{fill_id}\" borderId=\"{border_id}\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\">{inner}</xf>"
        ));
    }
    let _ = existing;
    let mut out = append(xml, "fonts", &fonts)?;
    out = append(&out, "fills", &fills)?;
    out = append(&out, "borders", &borders)?;
    out = append(&out, "cellXfs", &xfs)?;
    add_formats(out, root, &formats)
}

fn add_formats(xml: String, root: &Element, formats: &[String]) -> Result<String> {
    if formats.is_empty() {
        return Ok(xml);
    }
    if root.child("numFmts").is_some() {
        return append(&xml, "numFmts", formats);
    }
    let start = container(&xml, &["styleSheet"])?.content_start;
    let block = format!(
        "<numFmts count=\"{}\">{}</numFmts>",
        formats.len(),
        formats.concat()
    );
    if start == 0 {
        return Err(OfficeError::Package("styles".into()));
    }
    Ok(format!("{}{}{}", &xml[..start], block, &xml[start..]))
}
