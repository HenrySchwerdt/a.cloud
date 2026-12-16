use std::io::{Cursor, Read};

use quick_xml::{
    NsReader,
    events::{BytesStart, Event},
    name::ResolveResult,
};
use serde_json::{Value, json};

use crate::import::ImportError;

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

#[derive(Default)]
struct Paragraph {
    level: Option<u8>,
    align: Option<String>,
    content: Vec<Value>,
}

#[derive(Default)]
struct Run {
    bold: bool,
    italic: bool,
    underline: bool,
    strike: bool,
    color: Option<String>,
    font: Option<String>,
    size: Option<String>,
    text: String,
}

impl Run {
    fn marks(&self) -> Vec<Value> {
        let mut marks = Vec::new();
        for (enabled, name) in [
            (self.bold, "bold"),
            (self.italic, "italic"),
            (self.underline, "underline"),
            (self.strike, "strike"),
        ] {
            if enabled {
                marks.push(json!({"type": name}));
            }
        }
        let mut attrs = serde_json::Map::new();
        for (name, value) in [
            ("color", &self.color),
            ("fontFamily", &self.font),
            ("fontSize", &self.size),
        ] {
            if let Some(value) = value {
                attrs.insert(name.to_owned(), json!(value));
            }
        }
        if !attrs.is_empty() {
            marks.push(json!({"type": "textStyle", "attrs": attrs}));
        }
        marks
    }

    fn flush(&mut self, paragraph: &mut Paragraph) {
        if self.text.is_empty() {
            return;
        }
        let marks = self.marks();
        let mut node = json!({"type": "text", "text": std::mem::take(&mut self.text)});
        if !marks.is_empty() {
            node["marks"] = json!(marks);
        }
        paragraph.content.push(node);
    }
}

impl Paragraph {
    fn into_node(self) -> Value {
        let mut attrs = serde_json::Map::new();
        if let Some(level) = self.level {
            attrs.insert("level".into(), json!(level));
        }
        if let Some(align) = self.align {
            attrs.insert("textAlign".into(), json!(align));
        }
        let mut node = json!({
            "type": if self.level.is_some() { "heading" } else { "paragraph" },
            "content": self.content
        });
        if !attrs.is_empty() {
            node["attrs"] = json!(attrs);
        }
        node
    }
}

fn attribute(element: &BytesStart<'_>, key: &str) -> Result<Option<String>> {
    for attr in element.attributes() {
        let attr = attr?;
        if attr.key.local_name().as_ref() == key {
            return Ok(Some(
                attr.normalized_value(quick_xml::XmlVersion::Implicit1_0)?
                    .into_owned(),
            ));
        }
    }
    Ok(None)
}

fn enabled(value: Option<&str>) -> bool {
    !matches!(value, Some("0" | "false" | "off" | "none"))
}

fn paragraph_property(paragraph: &mut Paragraph, name: &str, value: Option<&str>) {
    match name {
        "pStyle" => {
            if let Some(value) = value {
                let normalized = value.to_ascii_lowercase().replace(' ', "");
                paragraph.level = normalized
                    .strip_prefix("heading")
                    .and_then(|n| n.parse::<u8>().ok())
                    .filter(|n| (1..=6).contains(n));
            }
        }
        "outlineLvl" => {
            paragraph.level = value
                .and_then(|v| v.parse::<u8>().ok())
                .filter(|v| *v < 6)
                .map(|v| v + 1);
        }
        "jc" => {
            paragraph.align = match value {
                Some("left" | "right" | "center") => value.map(str::to_owned),
                Some("both" | "distribute") => Some("justify".into()),
                _ => None,
            };
        }
        _ => {}
    }
}

fn run_property(run: &mut Run, element: &BytesStart<'_>, name: &str) -> Result<()> {
    let value = attribute(element, "val")?;
    match name {
        "b" => run.bold = enabled(value.as_deref()),
        "i" => run.italic = enabled(value.as_deref()),
        "u" => run.underline = enabled(value.as_deref()),
        "strike" => run.strike = enabled(value.as_deref()),
        "color" => {
            run.color = value
                .filter(|v| v.len() == 6 && v.bytes().all(|c| c.is_ascii_hexdigit()))
                .map(|v| format!("#{}", v.to_ascii_lowercase()));
        }
        "rFonts" => {
            run.font = attribute(element, "ascii")?
                .or(attribute(element, "hAnsi")?)
                .filter(|v| v.len() <= 256);
        }
        "sz" => {
            run.size = value
                .and_then(|v| v.parse::<u16>().ok())
                .filter(|v| (1..=800).contains(v))
                .map(|v| format!("{}pt", f64::from(v) / 2.0));
        }
        _ => {}
    }
    Ok(())
}

fn append_reference(text: &mut String, reference: &quick_xml::events::BytesRef<'_>) -> Result<()> {
    if let Some(ch) = reference.resolve_char_ref()? {
        text.push(ch);
        return Ok(());
    }
    let ch = match reference.xml10_content().as_ref() {
        "amp" => '&',
        "lt" => '<',
        "gt" => '>',
        "quot" => '"',
        "apos" => '\'',
        _ => return Err(ImportError::Invalid.into()),
    };
    text.push(ch);
    Ok(())
}

#[derive(Default)]
struct Reader {
    stack: Vec<String>,
    paragraph: Option<Paragraph>,
    run: Option<Run>,
    content: Vec<Value>,
}

impl Reader {
    fn start(&mut self, name: &str, word: bool, element: &BytesStart<'_>) -> Result<()> {
        let parent = self.stack.last().map(String::as_str);
        if word {
            match name {
                "p" => self.paragraph = Some(Paragraph::default()),
                "r" if self.paragraph.is_some() => self.run = Some(Run::default()),
                "pStyle" | "jc" | "outlineLvl" if parent == Some("pPr") => {
                    if let Some(paragraph) = &mut self.paragraph {
                        paragraph_property(paragraph, name, attribute(element, "val")?.as_deref());
                    }
                }
                "b" | "i" | "u" | "strike" | "color" | "rFonts" | "sz" if parent == Some("rPr") => {
                    if let Some(run) = &mut self.run {
                        run_property(run, element, name)?;
                    }
                }
                "tab" => {
                    if let Some(run) = &mut self.run {
                        run.text.push('\t');
                    }
                }
                "br" | "cr" => {
                    if let (Some(run), Some(paragraph)) = (&mut self.run, &mut self.paragraph) {
                        run.flush(paragraph);
                        paragraph.content.push(json!({"type": "hardBreak"}));
                    }
                }
                _ => {}
            }
        }
        Ok(())
    }

    fn end(&mut self, name: &str) {
        match name {
            "r" => {
                if let (Some(mut run), Some(paragraph)) = (self.run.take(), &mut self.paragraph) {
                    run.flush(paragraph);
                }
            }
            "p" => {
                if let Some(paragraph) = self.paragraph.take() {
                    self.content.push(paragraph.into_node());
                }
            }
            _ => {}
        }
    }

    fn text(&mut self) -> Option<&mut String> {
        if self.stack.last().is_some_and(|name| name == "t") {
            self.run.as_mut().map(|run| &mut run.text)
        } else {
            None
        }
    }
}

pub fn read_rich(bytes: &[u8]) -> Result<Value> {
    crate::import::read_docx(bytes)?;
    let mut archive = zip::ZipArchive::new(Cursor::new(bytes))?;
    let mut xml = Vec::new();
    archive
        .by_name("word/document.xml")?
        .take(8 * 1024 * 1024 + 1)
        .read_to_end(&mut xml)?;
    if xml.len() > 8 * 1024 * 1024 {
        return Err(ImportError::Limit.into());
    }
    let mut xml_reader = NsReader::from_reader(xml.as_slice());
    let mut reader = Reader::default();
    let mut events = 0usize;
    loop {
        events += 1;
        if events > 250_000 {
            return Err(ImportError::Limit.into());
        }
        let (namespace, event) = xml_reader.read_resolved_event()?;
        let word = matches!(namespace, ResolveResult::Bound(ns) if matches!(ns.as_ref(), "http://schemas.openxmlformats.org/wordprocessingml/2006/main" | "http://purl.oclc.org/ooxml/wordprocessingml/main"));
        match event {
            Event::Start(ref element) | Event::Empty(ref element) => {
                let local = element.local_name();
                let name = local.as_ref();
                let name = if word { name } else { "" };
                reader.start(name, word, element)?;
                if matches!(event, Event::Empty(_)) {
                    reader.end(name);
                } else {
                    reader.stack.push(name.to_owned());
                }
            }
            Event::End(_) => {
                let name = reader.stack.pop().ok_or(ImportError::Invalid)?;
                reader.end(&name);
            }
            Event::Text(ref text) => {
                if let Some(out) = reader.text() {
                    out.push_str(&text.xml10_content());
                }
            }
            Event::CData(ref text) => {
                if let Some(out) = reader.text() {
                    out.push_str(&text.xml10_content());
                }
            }
            Event::GeneralRef(ref reference) => {
                if let Some(out) = reader.text() {
                    append_reference(out, reference)?;
                }
            }
            Event::Eof => break,
            _ => {}
        }
    }
    Ok(json!({"type": "doc", "content": reader.content}))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn imports_plain_document() -> Result<()> {
        let bytes = crate::create_docx("  Grüß & 世界\t!\n\nDone ")?;
        let doc = read_rich(&bytes)?;
        assert_eq!(doc["type"], "doc");
        assert_eq!(doc["content"][0]["content"][0]["text"], "  Grüß & 世界\t!");
        assert_eq!(doc["content"][1]["content"], json!([]));
        assert_eq!(doc["content"][2]["content"][0]["text"], "Done ");
        Ok(())
    }

    #[test]
    fn reads_written_heading_and_marks() -> Result<()> {
        let doc = json!({"type":"doc","content":[{"type":"heading","attrs":{"level":2,"textAlign":"center"},"content":[{"type":"text","text":"A & B","marks":[{"type":"bold"},{"type":"textStyle","attrs":{"color":"#12ab34","fontSize":"16pt","fontFamily":"A & B"}}]},{"type":"hardBreak"}]}]});
        let imported = read_rich(&crate::write_rich(&doc)?)?;
        assert_eq!(imported["content"][0]["type"], "heading");
        assert_eq!(imported["content"][0]["attrs"], doc["content"][0]["attrs"]);
        assert_eq!(
            imported["content"][0]["content"][0],
            doc["content"][0]["content"][0]
        );
        assert_eq!(imported["content"][0]["content"][1]["type"], "hardBreak");
        Ok(())
    }

    #[test]
    fn reads_formatting() -> Result<()> {
        let mut archive = zip::ZipWriter::new(Cursor::new(Vec::new()));
        archive.start_file(
            "word/document.xml",
            zip::write::SimpleFileOptions::default(),
        )?;
        std::io::Write::write_all(&mut archive, br##"<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:pStyle w:val="Heading2"/><w:jc w:val="both"/></w:pPr><w:r><w:rPr><w:b/><w:i/><w:u w:val="single"/><w:strike/><w:color w:val="AB12CD"/><w:rFonts w:ascii="Arial"/><w:sz w:val="32"/></w:rPr><w:t>Hi &amp; bye</w:t><w:br/><w:t>Again</w:t></w:r></w:p></w:body></w:document>"##)?;
        let bytes = archive.finish()?.into_inner();
        let doc = read_rich(&bytes)?;
        let paragraph = &doc["content"][0];
        assert_eq!(paragraph["type"], "heading");
        assert_eq!(
            paragraph["attrs"],
            json!({"level": 2, "textAlign": "justify"})
        );
        assert_eq!(paragraph["content"][0]["text"], "Hi & bye");
        assert_eq!(
            paragraph["content"][0]["marks"][4]["attrs"],
            json!({"color": "#ab12cd", "fontFamily": "Arial", "fontSize": "16pt"})
        );
        assert_eq!(paragraph["content"][1]["type"], "hardBreak");
        Ok(())
    }
}
