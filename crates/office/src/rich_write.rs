use std::error::Error;
use std::io;

use serde_json::Value;

type Result<T> = std::result::Result<T, Box<dyn Error>>;

fn invalid(message: &str) -> Box<dyn Error> {
    io::Error::new(io::ErrorKind::InvalidData, message).into()
}

fn escape(value: &str) -> Result<String> {
    let mut result = String::new();
    for ch in value.chars() {
        match ch {
            '&' => result.push_str("&amp;"),
            '<' => result.push_str("&lt;"),
            '>' => result.push_str("&gt;"),
            '"' => result.push_str("&quot;"),
            '\'' => result.push_str("&apos;"),
            '\t'
            | '\n'
            | '\r'
            | '\u{20}'..='\u{d7ff}'
            | '\u{e000}'..='\u{fffd}'
            | '\u{10000}'..='\u{10ffff}' => result.push(ch),
            _ => return Err(invalid("invalid XML character")),
        }
    }
    Ok(result)
}

fn node_type(node: &Value) -> Result<&str> {
    node["type"]
        .as_str()
        .ok_or_else(|| invalid("missing node type"))
}

fn children(node: &Value) -> Result<&[Value]> {
    match node.get("content") {
        None => Ok(&[]),
        Some(value) => value
            .as_array()
            .map(Vec::as_slice)
            .ok_or_else(|| invalid("invalid content")),
    }
}

fn style_properties(mark: &Value, properties: &mut String, has_size: &mut bool) -> Result<()> {
    let attrs = &mark["attrs"];
    if let Some(font) = attrs["fontFamily"].as_str() {
        let font = escape(font)?;
        properties.push_str(&format!(
            "<w:rFonts w:ascii=\"{font}\" w:hAnsi=\"{font}\"/>"
        ));
    }
    if let Some(color) = attrs["color"].as_str() {
        let color = color
            .strip_prefix('#')
            .filter(|s| s.len() == 6 && s.bytes().all(|b| b.is_ascii_hexdigit()))
            .ok_or_else(|| invalid("invalid color"))?;
        properties.push_str(&format!("<w:color w:val=\"{color}\"/>"));
    }
    if let Some(font_size) = attrs["fontSize"].as_str() {
        *has_size = true;
        let size = font_size
            .strip_suffix("pt")
            .and_then(|s| s.parse::<f64>().ok())
            .filter(|n| n.is_finite() && *n >= 1.0 && *n <= 200.0)
            .ok_or_else(|| invalid("invalid font size"))?;
        let half_points = (size * 2.0).round() as u16;
        properties.push_str(&format!("<w:sz w:val=\"{half_points}\"/>"));
    }
    Ok(())
}

fn run(node: &Value, xml: &mut String, heading: Option<u64>) -> Result<()> {
    let mut properties = String::new();
    let mut bold = false;
    let mut size = false;
    if let Some(marks) = node.get("marks") {
        for mark in marks.as_array().ok_or_else(|| invalid("invalid marks"))? {
            match node_type(mark)? {
                "bold" => {
                    bold = true;
                    properties.push_str("<w:b/>");
                }
                "italic" => properties.push_str("<w:i/>"),
                "strike" => properties.push_str("<w:strike/>"),
                "underline" => properties.push_str("<w:u w:val=\"single\"/>"),
                "textStyle" => {
                    style_properties(mark, &mut properties, &mut size)?;
                }
                _ => return Err(invalid("unsupported mark")),
            }
        }
    }
    let text = node["text"]
        .as_str()
        .ok_or_else(|| invalid("missing text"))?;
    if let Some(level) = heading {
        if !bold {
            properties.push_str("<w:b/>");
        }
        if !size {
            let size = [36, 32, 28, 26, 24, 22][level as usize - 1];
            properties.push_str(&format!("<w:sz w:val=\"{size}\"/>"));
        }
    }
    xml.push_str("<w:r>");
    if !properties.is_empty() {
        xml.push_str("<w:rPr>");
        xml.push_str(&properties);
        xml.push_str("</w:rPr>");
    }
    xml.push_str("<w:t xml:space=\"preserve\">");
    for (index, part) in text.split('\t').enumerate() {
        if index > 0 {
            xml.push_str("</w:t><w:tab/><w:t xml:space=\"preserve\">");
        }
        xml.push_str(&escape(part)?);
    }
    xml.push_str("</w:t></w:r>");
    Ok(())
}

pub fn write_rich(doc: &Value) -> Result<Vec<u8>> {
    if node_type(doc)? != "doc" {
        return Err(invalid("expected doc"));
    }
    let mut xml = String::from(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>"#,
    );
    for block in children(doc)? {
        let heading = match node_type(block)? {
            "paragraph" => None,
            "heading" => Some(
                block["attrs"]["level"]
                    .as_u64()
                    .filter(|n| (1..=6).contains(n))
                    .ok_or_else(|| invalid("invalid heading level"))?,
            ),
            _ => return Err(invalid("unsupported block")),
        };
        let alignment = match block["attrs"]["textAlign"].as_str() {
            None | Some("left") => None,
            Some("center") => Some("center"),
            Some("right") => Some("right"),
            Some("justify") => Some("both"),
            _ => return Err(invalid("invalid alignment")),
        };
        xml.push_str("<w:p>");
        if heading.is_some() || alignment.is_some() {
            xml.push_str("<w:pPr>");
            if let Some(level) = heading {
                xml.push_str(&format!("<w:outlineLvl w:val=\"{}\"/>", level - 1));
            }
            if let Some(align) = alignment {
                xml.push_str(&format!("<w:jc w:val=\"{align}\"/>"));
            }
            xml.push_str("</w:pPr>");
        }
        for inline in children(block)? {
            match node_type(inline)? {
                "text" => run(inline, &mut xml, heading)?,
                "hardBreak" => xml.push_str("<w:r><w:br/></w:r>"),
                _ => return Err(invalid("unsupported inline node")),
            }
        }
        xml.push_str("</w:p>");
    }
    xml.push_str("</w:body></w:document>");
    Ok(crate::docx::package(&xml)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::io::{Cursor, Read};

    #[test]
    fn writes_formatted_document() -> Result<()> {
        let doc = json!({"type":"doc","content":[{"type":"heading","attrs":{"level":2,"textAlign":"center"},"content":[{"type":"text","text":"A & B","marks":[{"type":"bold"},{"type":"textStyle","attrs":{"color":"#12ab34","fontSize":"16pt","fontFamily":"A & B"}}]},{"type":"hardBreak"}]}]});
        let mut archive = zip::ZipArchive::new(Cursor::new(write_rich(&doc)?))?;
        let mut xml = String::new();
        archive
            .by_name("word/document.xml")?
            .read_to_string(&mut xml)?;
        for expected in [
            "A &amp; B",
            "<w:b/>",
            "w:val=\"12ab34\"",
            "w:val=\"32\"",
            "w:val=\"center\"",
            "<w:br/>",
        ] {
            assert!(xml.contains(expected));
        }
        Ok(())
    }

    #[test]
    fn rejects_invalid_document() {
        assert!(
            write_rich(&json!({"type":"doc","content":[{"type":"heading","attrs":{"level":99}}]}))
                .is_err()
        );
        assert!(write_rich(&json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"\u{0}"}]}]})).is_err());
    }
}
