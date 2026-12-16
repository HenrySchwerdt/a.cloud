use std::io::{Cursor, Read};

use quick_xml::XmlVersion;
use quick_xml::events::Event;
use quick_xml::reader::Reader;
use zip::ZipArchive;

use crate::{ExtractError, Kind, MAX_TEXT_BYTES};

const MAX_ENTRIES: usize = 20_000;
const MAX_PART_BYTES: u64 = 64 * 1024 * 1024;
const MAX_SLIDES: usize = 1000;

type Archive = ZipArchive<Cursor<Vec<u8>>>;

fn unsupported(error: impl std::fmt::Display) -> ExtractError {
    ExtractError::Unsupported(error.to_string())
}

pub fn text(kind: Kind, bytes: Vec<u8>) -> Result<String, ExtractError> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(unsupported)?;
    if archive.len() > MAX_ENTRIES {
        return Err(unsupported("too many parts"));
    }
    match kind {
        Kind::Docx => part_text(&mut archive, "word/document.xml", &["p"], &["t"]),
        Kind::Xlsx => workbook(&mut archive),
        Kind::Pptx => slides(&mut archive),
        Kind::Pdf => Err(unsupported("not an office package")),
    }
}

fn read_part(archive: &mut Archive, name: &str) -> Result<Option<Vec<u8>>, ExtractError> {
    let Ok(file) = archive.by_name(name) else {
        return Ok(None);
    };
    let mut bytes = Vec::new();
    file.take(MAX_PART_BYTES + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > MAX_PART_BYTES {
        return Err(unsupported("a part is too large"));
    }
    Ok(Some(bytes))
}

fn local(name: &str) -> &str {
    name.rsplit(':').next().unwrap_or(name)
}

fn entity(reference: &quick_xml::events::BytesRef<'_>) -> Result<String, ExtractError> {
    if let Some(character) = reference.resolve_char_ref().map_err(unsupported)? {
        return Ok(character.to_string());
    }
    Ok(match &**reference {
        "lt" => "<".to_owned(),
        "gt" => ">".to_owned(),
        "amp" => "&".to_owned(),
        "quot" => "\"".to_owned(),
        "apos" => "'".to_owned(),
        _ => String::new(),
    })
}

fn xml_text(bytes: &[u8], breaks: &[&str], texts: &[&str]) -> Result<String, ExtractError> {
    let mut reader = Reader::from_reader(bytes);
    reader.config_mut().check_end_names = false;
    let mut out = String::new();
    let mut inside = false;
    loop {
        match reader.read_event().map_err(unsupported)? {
            Event::Start(start) => {
                inside = texts.contains(&local(start.name().as_ref()));
            }
            Event::Text(text) if inside => {
                out.push_str(&text.xml_content(XmlVersion::Implicit1_0));
            }
            Event::GeneralRef(reference) if inside => out.push_str(&entity(&reference)?),
            Event::End(end) => {
                inside = false;
                if breaks.contains(&local(end.name().as_ref())) {
                    out.push('\n');
                }
            }
            Event::Eof => break,
            _ => {}
        }
        if out.len() > MAX_TEXT_BYTES {
            break;
        }
    }
    Ok(out)
}

fn part_text(
    archive: &mut Archive,
    name: &str,
    breaks: &[&str],
    texts: &[&str],
) -> Result<String, ExtractError> {
    let bytes = read_part(archive, name)?.ok_or_else(|| unsupported("a part is missing"))?;
    xml_text(&bytes, breaks, texts)
}

fn numbered(archive: &mut Archive, prefix: &str) -> Vec<String> {
    let mut names: Vec<String> = Vec::new();
    for index in 0..archive.len() {
        let Ok(entry) = archive.by_index_raw(index) else {
            continue;
        };
        if let Ok(name) = entry.name()
            && name.starts_with(prefix)
            && name.ends_with(".xml")
        {
            names.push(name.into_owned());
        }
    }
    names.sort_by_key(|name| {
        let digits: String = name.chars().filter(char::is_ascii_digit).collect();
        (digits.parse::<u64>().unwrap_or(0), name.clone())
    });
    names.truncate(MAX_SLIDES);
    names
}

fn slides(archive: &mut Archive) -> Result<String, ExtractError> {
    let mut out = String::new();
    for name in numbered(archive, "ppt/slides/slide") {
        out.push_str(&part_text(archive, &name, &["p"], &["t"])?);
        out.push('\n');
    }
    for name in numbered(archive, "ppt/notesSlides/notesSlide") {
        out.push_str(&part_text(archive, &name, &["p"], &["t"])?);
        out.push('\n');
    }
    Ok(out)
}

fn workbook(archive: &mut Archive) -> Result<String, ExtractError> {
    let shared = match read_part(archive, "xl/sharedStrings.xml")? {
        Some(bytes) => xml_text(&bytes, &["si"], &["t"])?,
        None => String::new(),
    };
    let mut out = String::new();
    if let Some(bytes) = read_part(archive, "xl/workbook.xml")? {
        out.push_str(&sheet_names(&bytes)?);
    }
    out.push_str(&shared);
    for name in numbered(archive, "xl/worksheets/sheet") {
        if let Some(bytes) = read_part(archive, &name)? {
            out.push_str(&xml_text(&bytes, &["row"], &["t"])?);
        }
    }
    Ok(out)
}

fn sheet_names(bytes: &[u8]) -> Result<String, ExtractError> {
    let mut reader = Reader::from_reader(bytes);
    let mut out = String::new();
    loop {
        match reader.read_event().map_err(unsupported)? {
            Event::Start(tag) | Event::Empty(tag) if local(tag.name().as_ref()) == "sheet" => {
                for attribute in tag.attributes().flatten() {
                    if attribute.key.as_ref() == "name" {
                        let value = attribute
                            .normalized_value(XmlVersion::Implicit1_0)
                            .map_err(unsupported)?;
                        out.push_str(&value);
                        out.push('\n');
                    }
                }
            }
            Event::Eof => break,
            _ => {}
        }
    }
    Ok(out)
}
