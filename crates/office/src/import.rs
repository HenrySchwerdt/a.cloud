use std::io::{Cursor, Read};

use quick_xml::{NsReader, events::Event, name::ResolveResult};
use thiserror::Error;

const MAX_PACKAGE: usize = 32 * 1024 * 1024;
const MAX_DOCUMENT: u64 = 8 * 1024 * 1024;
const MAX_ENTRIES: usize = 4096;
const MAX_DEPTH: usize = 128;
const WORD_NS: &[u8] = b"http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const STRICT_WORD_NS: &[u8] = b"http://purl.oclc.org/ooxml/wordprocessingml/main";

#[derive(Debug, Error)]
pub enum ImportError {
    #[error("DOCX exceeds import limits")]
    Limit,
    #[error("Invalid DOCX document")]
    Invalid,
    #[error(transparent)]
    Zip(#[from] zip::result::ZipError),
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Xml(#[from] quick_xml::Error),
}

pub fn read_docx(bytes: &[u8]) -> Result<String, ImportError> {
    if bytes.len() > MAX_PACKAGE {
        return Err(ImportError::Limit);
    }
    let mut archive = zip::ZipArchive::new(Cursor::new(bytes))?;
    if archive.len() > MAX_ENTRIES {
        return Err(ImportError::Limit);
    }
    let document = archive.by_name("word/document.xml")?;
    if document.size() > MAX_DOCUMENT {
        return Err(ImportError::Limit);
    }
    let mut xml = Vec::new();
    document.take(MAX_DOCUMENT + 1).read_to_end(&mut xml)?;
    if xml.len() as u64 > MAX_DOCUMENT {
        return Err(ImportError::Limit);
    }
    parse_document(&xml)
}

fn word_name(namespace: &ResolveResult<'_>, local: &[u8]) -> bool {
    matches!(namespace, ResolveResult::Bound(ns) if ns.as_ref().as_bytes() == WORD_NS || ns.as_ref().as_bytes() == STRICT_WORD_NS)
        && !local.is_empty()
}

#[derive(Default)]
struct DocumentText {
    output: String,
    depth: usize,
    text_depth: Option<usize>,
    paragraph_depth: Option<usize>,
    paragraphs: usize,
    root_seen: bool,
}

impl DocumentText {
    fn start(&mut self, word: bool, local: &[u8], empty: bool) -> Result<(), ImportError> {
        if self.depth == 0 {
            if self.root_seen || !word || local != b"document" {
                return Err(ImportError::Invalid);
            }
            self.root_seen = true;
        }
        if self.depth >= MAX_DEPTH {
            return Err(ImportError::Limit);
        }
        if word && local == b"p" {
            if self.paragraph_depth.is_some() {
                return Err(ImportError::Invalid);
            }
            if self.paragraphs > 0 {
                self.output.push('\n');
            }
            self.paragraphs += 1;
            if !empty {
                self.paragraph_depth = Some(self.depth);
            }
        } else if self.paragraph_depth.is_some() && word {
            match local {
                b"t" if !empty => self.text_depth = Some(self.depth),
                b"tab" => self.output.push('\t'),
                b"br" | b"cr" => self.output.push('\n'),
                _ => {}
            }
        }
        if !empty {
            self.depth += 1;
        }
        Ok(())
    }

    fn end(&mut self) -> Result<(), ImportError> {
        self.depth = self.depth.checked_sub(1).ok_or(ImportError::Invalid)?;
        if self.text_depth == Some(self.depth) {
            self.text_depth = None;
        }
        if self.paragraph_depth == Some(self.depth) {
            self.paragraph_depth = None;
        }
        Ok(())
    }
}

fn parse_document(xml: &[u8]) -> Result<String, ImportError> {
    let mut reader = NsReader::from_reader(xml);
    let mut document = DocumentText::default();
    loop {
        let (namespace, event) = reader.read_resolved_event()?;
        match event {
            Event::Start(ref element) | Event::Empty(ref element) => {
                let name = element.local_name();
                let local = name.as_ref().as_bytes();
                document.start(
                    word_name(&namespace, local),
                    local,
                    matches!(event, Event::Empty(_)),
                )?;
            }
            Event::End(_) => document.end()?,
            Event::Text(ref text) if document.text_depth.is_some() => {
                document.output.push_str(&text.xml10_content());
            }
            Event::CData(ref text) if document.text_depth.is_some() => {
                document.output.push_str(&text.xml10_content());
            }
            Event::GeneralRef(ref reference) if document.text_depth.is_some() => {
                append_reference(&mut document.output, reference)?;
            }
            Event::DocType(_) => return Err(ImportError::Invalid),
            Event::Eof => break,
            _ => {}
        }
    }
    if !document.root_seen || document.depth != 0 {
        return Err(ImportError::Invalid);
    }
    Ok(document.output)
}

fn append_reference(
    output: &mut String,
    reference: &quick_xml::events::BytesRef<'_>,
) -> Result<(), ImportError> {
    if let Some(ch) = reference.resolve_char_ref()? {
        output.push(ch);
        return Ok(());
    }
    let ch = match reference.xml10_content().as_ref() {
        "amp" => '&',
        "lt" => '<',
        "gt" => '>',
        "quot" => '"',
        "apos" => '\'',
        _ => return Err(ImportError::Invalid),
    };
    output.push(ch);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::create_docx;

    #[test]
    fn round_trip() -> Result<(), Box<dyn std::error::Error>> {
        let text = "  Grüß & <世界>\t \"'\n\nDone ";
        assert_eq!(read_docx(&create_docx(text)?)?, text);
        Ok(())
    }

    #[test]
    fn handles_namespaces_breaks_and_references() -> Result<(), ImportError> {
        let xml = br#"<x:document xmlns:x="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><x:body><x:p><x:r><x:t>A&#x1F600;&amp;B</x:t><x:br/><x:t>C</x:t><x:tab/><x:cr/></x:r></x:p><x:p/><x:p><x:r><x:t>D</x:t></x:r></x:p></x:body></x:document>"#;
        assert_eq!(parse_document(xml)?, "A😀&B\nC\t\n\n\nD");
        Ok(())
    }

    #[test]
    fn rejects_invalid_documents() {
        assert!(read_docx(b"not a zip").is_err());
        assert!(parse_document(b"<document/>").is_err());
        assert!(parse_document(b"<!DOCTYPE document><document/>").is_err());
        assert!(parse_document(b"<x:document xmlns:x='http://schemas.openxmlformats.org/wordprocessingml/2006/main'><x:p>").is_err());
    }
}
