use std::borrow::Cow;

use mail_parser::{Message, MessagePart};

use super::command::{Section, SectionSpec};

fn step<'m>(current: MessagePart<'m>, number: u32) -> Option<MessagePart<'m>> {
    let current = match current.nested() {
        Some(nested) => nested.root_part(),
        None => current,
    };
    if current.is_multipart() {
        let index = usize::try_from(number).ok()?.checked_sub(1)?;
        current.children().nth(index)
    } else if number == 1 {
        Some(current)
    } else {
        None
    }
}

pub fn locate<'m>(message: &'m Message<'m>, path: &[u32]) -> Option<MessagePart<'m>> {
    let mut current = message.root().root_part();
    for &number in path {
        current = step(current, number)?;
    }
    Some(current)
}

fn header_fields(block: &[u8], names: &[String], exclude: bool) -> Vec<u8> {
    let mut out = Vec::new();
    let mut keep = false;
    let mut at = 0;
    while at < block.len() {
        let end = block[at..]
            .iter()
            .position(|&b| b == b'\n')
            .map_or(block.len(), |p| at + p + 1);
        let line = &block[at..end];
        at = end;
        let is_blank = line == b"\r\n" || line == b"\n";
        if is_blank {
            break;
        }
        if !matches!(line.first(), Some(b' ' | b'\t')) {
            let name_end = line.iter().position(|&b| b == b':').unwrap_or(line.len());
            let name = String::from_utf8_lossy(&line[..name_end]);
            let name = name.trim();
            let listed = names.iter().any(|wanted| wanted.eq_ignore_ascii_case(name));
            keep = listed != exclude;
        }
        if keep {
            out.extend_from_slice(line);
        }
    }
    out.extend_from_slice(b"\r\n");
    out
}

pub fn extract<'m>(message: &'m Message<'m>, section: &Section) -> Option<Cow<'m, [u8]>> {
    if section.path.is_empty() && section.spec.is_none() {
        return Some(Cow::Borrowed(message.raw()));
    }
    let part = locate(message, &section.path)?;
    let target = match (part.nested(), &section.spec) {
        (Some(nested), Some(spec)) if !matches!(spec, SectionSpec::Mime) => nested.root_part(),
        _ => part,
    };
    match &section.spec {
        None => Some(Cow::Borrowed(part.raw_body())),
        Some(SectionSpec::Header | SectionSpec::Mime) => Some(Cow::Borrowed(target.raw_headers())),
        Some(SectionSpec::Text) => Some(Cow::Borrowed(target.raw_body())),
        Some(SectionSpec::HeaderFields { names, exclude }) => Some(Cow::Owned(header_fields(
            target.raw_headers(),
            names,
            *exclude,
        ))),
    }
}

pub fn label(section: &Section) -> String {
    let mut text = section
        .path
        .iter()
        .map(u32::to_string)
        .collect::<Vec<_>>()
        .join(".");
    let spec = match &section.spec {
        None => return text,
        Some(SectionSpec::Header) => "HEADER".to_owned(),
        Some(SectionSpec::Text) => "TEXT".to_owned(),
        Some(SectionSpec::Mime) => "MIME".to_owned(),
        Some(SectionSpec::HeaderFields { names, exclude }) => format!(
            "HEADER.FIELDS{} ({})",
            if *exclude { ".NOT" } else { "" },
            names.join(" ")
        ),
    };
    if !text.is_empty() {
        text.push('.');
    }
    text.push_str(&spec);
    text
}
