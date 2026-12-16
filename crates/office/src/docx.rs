use std::io::{Cursor, Write};

use thiserror::Error;
use zip::{ZipWriter, write::SimpleFileOptions};

const CONTENT_TYPES: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>"#;
const RELATIONSHIPS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>"#;

#[derive(Debug, Error)]
pub enum DocxError {
    #[error("Invalid XML character U+{0:04X}")]
    InvalidCharacter(u32),
    #[error(transparent)]
    Zip(#[from] zip::result::ZipError),
    #[error(transparent)]
    Io(#[from] std::io::Error),
}

pub fn create_docx(text: &str) -> Result<Vec<u8>, DocxError> {
    let document = document_xml(text)?;
    package(&document)
}

pub(crate) fn package(document: &str) -> Result<Vec<u8>, DocxError> {
    let mut archive = ZipWriter::new(Cursor::new(Vec::new()));
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
    for (name, contents) in [
        ("[Content_Types].xml", CONTENT_TYPES),
        ("_rels/.rels", RELATIONSHIPS),
        ("word/document.xml", document),
    ] {
        archive.start_file(name, options)?;
        archive.write_all(contents.as_bytes())?;
    }
    Ok(archive.finish()?.into_inner())
}

fn document_xml(text: &str) -> Result<String, DocxError> {
    let mut xml = String::from(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>"#,
    );
    let normalized = text.replace("\r\n", "\n").replace('\r', "\n");
    for paragraph in normalized.split('\n') {
        xml.push_str("<w:p><w:r><w:t xml:space=\"preserve\">");
        for ch in paragraph.chars() {
            match ch {
                '&' => xml.push_str("&amp;"),
                '<' => xml.push_str("&lt;"),
                '>' => xml.push_str("&gt;"),
                '"' => xml.push_str("&quot;"),
                '\'' => xml.push_str("&apos;"),
                '\t' => xml.push_str("</w:t><w:tab/><w:t xml:space=\"preserve\">"),
                '\u{20}'..='\u{d7ff}' | '\u{e000}'..='\u{fffd}' | '\u{10000}'..='\u{10ffff}' => {
                    xml.push(ch)
                }
                _ => return Err(DocxError::InvalidCharacter(ch as u32)),
            }
        }
        xml.push_str("</w:t></w:r></w:p>");
    }
    xml.push_str("</w:body></w:document>");
    Ok(xml)
}

#[cfg(test)]
mod tests {
    use std::io::Read;

    use super::*;

    #[test]
    fn package_contains_escaped_unicode_paragraphs_and_tabs()
    -> Result<(), Box<dyn std::error::Error>> {
        let bytes = create_docx("  Grüß & <世界>\t \"'\r\n\nDone ")?;
        let mut archive = zip::ZipArchive::new(Cursor::new(bytes))?;
        assert_eq!(archive.len(), 3);
        for name in ["[Content_Types].xml", "_rels/.rels"] {
            assert!(archive.by_name(name)?.size() > 0);
        }
        let mut document = String::new();
        archive
            .by_name("word/document.xml")?
            .read_to_string(&mut document)?;
        assert_eq!(document.matches("<w:p>").count(), 3);
        assert!(document.contains("  Grüß &amp; &lt;世界&gt;"));
        assert!(document.contains("<w:tab/>"));
        assert!(document.contains("&quot;&apos;"));
        assert!(document.contains("Done "));
        Ok(())
    }

    #[test]
    fn rejects_invalid_xml_characters() {
        assert!(matches!(
            create_docx("a\0b"),
            Err(DocxError::InvalidCharacter(0))
        ));
        assert!(matches!(
            create_docx("\u{fffe}"),
            Err(DocxError::InvalidCharacter(0xfffe))
        ));
    }
}
