use mail_parser::{Message, MessageParser};

use super::body::{envelope, structure};
use super::command::{FetchItem, Section};
use super::dates::format_internal;
use super::response::{literal, number};
use super::section::{extract, label, locate};

pub struct Row {
    pub seq: usize,
    pub uid: i64,
    pub flags: Vec<String>,
    pub internal_date: i64,
    pub size: i64,
    pub modseq: i64,
}

pub fn parser() -> MessageParser {
    MessageParser::new().max_depth(32).max_parts(2000)
}

pub fn needs_raw(items: &[FetchItem]) -> bool {
    items.iter().any(|item| {
        matches!(
            item,
            FetchItem::Envelope
                | FetchItem::BodyStructure { .. }
                | FetchItem::Section { .. }
                | FetchItem::Binary { .. }
                | FetchItem::BinarySize(_)
        )
    })
}

fn partial_slice(data: &[u8], partial: Option<(u64, u64)>) -> (&[u8], Option<u64>) {
    let Some((start, length)) = partial else {
        return (data, None);
    };
    let begin = usize::try_from(start).unwrap_or(usize::MAX).min(data.len());
    let end = begin
        .saturating_add(usize::try_from(length).unwrap_or(usize::MAX))
        .min(data.len());
    (&data[begin..end], Some(start))
}

fn section_item(
    out: &mut Vec<u8>,
    message: &Message<'_>,
    section: &Section,
    partial: Option<(u64, u64)>,
    legacy: Option<&str>,
) {
    let name = match legacy {
        Some(name) => name.to_owned(),
        None => format!("BODY[{}]", label(section)),
    };
    let Some(data) = extract(message, section) else {
        out.extend_from_slice(name.as_bytes());
        out.extend_from_slice(b" NIL");
        return;
    };
    let (slice, origin) = partial_slice(&data, partial);
    out.extend_from_slice(name.as_bytes());
    if let Some(origin) = origin {
        out.push(b'<');
        number(out, origin);
        out.push(b'>');
    }
    out.push(b' ');
    literal(out, slice);
}

fn binary_item(
    out: &mut Vec<u8>,
    message: &Message<'_>,
    path: &[u32],
    partial: Option<(u64, u64)>,
) {
    let path_text = path
        .iter()
        .map(u32::to_string)
        .collect::<Vec<_>>()
        .join(".");
    let decoded = locate(message, path).map(|part| part.decoded().into_owned());
    out.extend_from_slice(format!("BINARY[{path_text}]").as_bytes());
    match decoded {
        Some(bytes) => {
            let (slice, origin) = partial_slice(&bytes, partial);
            if let Some(origin) = origin {
                out.push(b'<');
                number(out, origin);
                out.push(b'>');
            }
            out.push(b' ');
            literal(out, slice);
        }
        None => out.extend_from_slice(b" NIL"),
    }
}

fn binary_size(out: &mut Vec<u8>, message: &Message<'_>, path: &[u32]) {
    let size = locate(message, path).map_or(0, |part| part.decoded().len());
    let path_text = path
        .iter()
        .map(u32::to_string)
        .collect::<Vec<_>>()
        .join(".");
    out.extend_from_slice(format!("BINARY.SIZE[{path_text}] {size}").as_bytes());
}

fn body_structure(out: &mut Vec<u8>, message: &Message<'_>, extended: bool) {
    out.extend_from_slice(if extended {
        b"BODYSTRUCTURE "
    } else {
        b"BODY "
    });
    structure(out, message.root().root_part(), extended, 0);
}

fn render_item(out: &mut Vec<u8>, item: &FetchItem, message: &Message<'_>, row: &Row) {
    match item {
        FetchItem::Flags => flags(out, row),
        FetchItem::Uid => {
            out.extend_from_slice(b"UID ");
            number(out, row.uid);
        }
        FetchItem::InternalDate => {
            out.extend_from_slice(b"INTERNALDATE \"");
            out.extend_from_slice(format_internal(row.internal_date).as_bytes());
            out.push(b'"');
        }
        FetchItem::Size => {
            out.extend_from_slice(b"RFC822.SIZE ");
            number(out, row.size);
        }
        FetchItem::Envelope => {
            out.extend_from_slice(b"ENVELOPE ");
            envelope(out, message.root());
        }
        FetchItem::BodyStructure { extended } => body_structure(out, message, *extended),
        FetchItem::Section {
            section,
            partial,
            legacy,
            ..
        } => {
            section_item(out, message, section, *partial, *legacy);
        }
        FetchItem::Binary { path, partial, .. } => binary_item(out, message, path, *partial),
        FetchItem::BinarySize(path) => binary_size(out, message, path),
        FetchItem::ModSeq => {
            out.extend_from_slice(b"MODSEQ (");
            number(out, row.modseq);
            out.push(b')');
        }
    }
}

pub fn render(
    raw: Option<&[u8]>,
    items: &[FetchItem],
    row: &Row,
    force_flags: bool,
    out: &mut Vec<u8>,
) {
    let message = raw.map(|bytes| parser().parse(bytes).unwrap_or_default());
    let empty = Message::default();
    let message = message.as_ref().unwrap_or(&empty);
    number(out, "* ");
    number(out, row.seq);
    out.extend_from_slice(b" FETCH (");
    let mut first = true;
    let mut separate = |out: &mut Vec<u8>| {
        if !first {
            out.push(b' ');
        }
        first = false;
    };
    if force_flags && !items.contains(&FetchItem::Flags) {
        separate(out);
        flags(out, row);
    }
    for item in items {
        separate(out);
        render_item(out, item, message, row);
    }
    out.extend_from_slice(b")\r\n");
}

fn flags(out: &mut Vec<u8>, row: &Row) {
    out.extend_from_slice(b"FLAGS ");
    super::response::flag_list(out, &row.flags);
}
