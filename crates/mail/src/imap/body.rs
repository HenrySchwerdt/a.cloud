use mail_parser::{AddressList, MessagePart, MessageRef, PartKind};

use super::response::{encode_2047, nstring, number, string};

const MAX_DEPTH: usize = 32;

fn unfolded(raw: &[u8]) -> String {
    let text = String::from_utf8_lossy(raw);
    let joined: Vec<&str> = text
        .split(['\r', '\n'])
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect();
    encode_2047(&joined.join(" "))
}

fn header_string(message: MessageRef<'_>, name: &str) -> Option<String> {
    let header = message.headers().get(name)?;
    let value = unfolded(header.raw_value());
    (!value.is_empty()).then_some(value)
}

fn param_value(out: &mut Vec<u8>, name: &str, value: &str) {
    if value.is_ascii() {
        string(out, name.as_bytes());
        out.push(b' ');
        string(out, value.as_bytes());
    } else {
        string(out, format!("{name}*").as_bytes());
        out.push(b' ');
        let mut encoded = String::from("utf-8''");
        for byte in value.bytes() {
            if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'.' | b'_' | b'~') {
                encoded.push(char::from(byte));
            } else {
                encoded.push_str(&format!("%{byte:02X}"));
            }
        }
        string(out, encoded.as_bytes());
    }
}

fn params(out: &mut Vec<u8>, attributes: Vec<(&str, &str)>) {
    if attributes.is_empty() {
        out.extend_from_slice(b"NIL");
        return;
    }
    out.push(b'(');
    for (position, (name, value)) in attributes.iter().enumerate() {
        if position > 0 {
            out.push(b' ');
        }
        param_value(out, name, value);
    }
    out.push(b')');
}

fn address_list(out: &mut Vec<u8>, list: Option<AddressList<'_>>) {
    let Some(list) = list else {
        out.extend_from_slice(b"NIL");
        return;
    };
    let mailboxes: Vec<_> = list.mailboxes().take(200).collect();
    if mailboxes.is_empty() {
        out.extend_from_slice(b"NIL");
        return;
    }
    out.push(b'(');
    for mailbox in mailboxes {
        out.push(b'(');
        let name = mailbox.name().map(encode_2047);
        nstring(out, name.as_deref().map(str::as_bytes));
        out.extend_from_slice(b" NIL ");
        let address = mailbox.address().unwrap_or_default();
        let (local, domain) = address.rsplit_once('@').unwrap_or((address, ""));
        nstring(out, Some(local.as_bytes()));
        out.push(b' ');
        nstring(out, (!domain.is_empty()).then_some(domain.as_bytes()));
        out.push(b')');
    }
    out.push(b')');
}

pub fn envelope(out: &mut Vec<u8>, message: MessageRef<'_>) {
    let headers = message.headers();
    out.push(b'(');
    nstring(
        out,
        header_string(message, "Date").as_deref().map(str::as_bytes),
    );
    out.push(b' ');
    nstring(
        out,
        header_string(message, "Subject")
            .as_deref()
            .map(str::as_bytes),
    );
    out.push(b' ');
    address_list(out, headers.from());
    out.push(b' ');
    address_list(out, headers.sender().or_else(|| headers.from()));
    out.push(b' ');
    address_list(out, headers.reply_to().or_else(|| headers.from()));
    out.push(b' ');
    address_list(out, headers.to());
    out.push(b' ');
    address_list(out, headers.cc());
    out.push(b' ');
    address_list(out, headers.bcc());
    out.push(b' ');
    nstring(
        out,
        header_string(message, "In-Reply-To")
            .as_deref()
            .map(str::as_bytes),
    );
    out.push(b' ');
    nstring(
        out,
        header_string(message, "Message-ID")
            .as_deref()
            .map(str::as_bytes),
    );
    out.push(b')');
}

fn line_count(bytes: &[u8]) -> usize {
    bytes.iter().filter(|&&b| b == b'\n').count()
}

fn extension(out: &mut Vec<u8>, part: MessagePart<'_>, with_md5: bool) {
    if with_md5 {
        out.extend_from_slice(b" NIL");
    }
    out.push(b' ');
    match part.content_disposition() {
        Some(disposition) => {
            out.push(b'(');
            string(out, disposition.ctype().to_ascii_lowercase().as_bytes());
            out.push(b' ');
            params(out, disposition.attributes().collect());
            out.push(b')');
        }
        None => out.extend_from_slice(b"NIL"),
    }
    out.push(b' ');
    match part.content_language() {
        Some(list) => {
            let languages: Vec<_> = list.iter().collect();
            if languages.is_empty() {
                out.extend_from_slice(b"NIL");
            } else {
                out.push(b'(');
                for (position, language) in languages.iter().enumerate() {
                    if position > 0 {
                        out.push(b' ');
                    }
                    string(out, language.as_bytes());
                }
                out.push(b')');
            }
        }
        None => out.extend_from_slice(b"NIL"),
    }
    out.push(b' ');
    nstring(out, part.content_location().map(str::as_bytes));
}

fn basic_fields(out: &mut Vec<u8>, part: MessagePart<'_>, ctype: &str, subtype: &str) {
    string(out, ctype.as_bytes());
    out.push(b' ');
    string(out, subtype.as_bytes());
    out.push(b' ');
    let attributes = part
        .content_type()
        .map(|c| c.attributes().collect())
        .unwrap_or_default();
    params(out, attributes);
    out.push(b' ');
    let id = part
        .content_id()
        .map(|id| format!("<{}>", id.trim_matches(['<', '>'])));
    nstring(out, id.as_deref().map(str::as_bytes));
    out.push(b' ');
    nstring(out, part.content_description().map(str::as_bytes));
    out.push(b' ');
    let encoding = part
        .content_transfer_encoding()
        .unwrap_or("7bit")
        .to_ascii_lowercase();
    string(out, encoding.as_bytes());
    out.push(b' ');
    number(out, part.raw_body().len());
}

fn generic(out: &mut Vec<u8>) {
    out.extend_from_slice(b"(\"application\" \"octet-stream\" NIL NIL NIL \"7bit\" 0)");
}

fn default_subtype(ctype: &str) -> &'static str {
    if ctype == "text" {
        "plain"
    } else {
        "octet-stream"
    }
}

fn multipart_structure(
    out: &mut Vec<u8>,
    part: MessagePart<'_>,
    subtype: &str,
    extended: bool,
    depth: usize,
) {
    out.push(b'(');
    let mut any = false;
    for child in part.children() {
        structure(out, child, extended, depth + 1);
        any = true;
    }
    if !any {
        generic(out);
    }
    out.push(b' ');
    string(out, subtype.as_bytes());
    if extended {
        out.push(b' ');
        params(
            out,
            part.content_type()
                .map(|c| c.attributes().collect())
                .unwrap_or_default(),
        );
        extension(out, part, false);
    }
    out.push(b')');
}

pub fn structure(out: &mut Vec<u8>, part: MessagePart<'_>, extended: bool, depth: usize) {
    if depth > MAX_DEPTH {
        generic(out);
        return;
    }
    let content = part.content_type();
    let ctype = content
        .as_ref()
        .map_or("text", |c| c.ctype())
        .to_ascii_lowercase();
    let subtype = content.as_ref().and_then(|c| c.subtype()).map_or_else(
        || default_subtype(&ctype).to_owned(),
        str::to_ascii_lowercase,
    );
    if part.is_multipart() {
        multipart_structure(out, part, &subtype, extended, depth);
        return;
    }
    out.push(b'(');
    basic_fields(out, part, &ctype, &subtype);
    if let PartKind::Message(nested) = part.kind() {
        out.push(b' ');
        envelope(out, nested);
        out.push(b' ');
        structure(out, nested.root_part(), extended, depth + 1);
        out.push(b' ');
        number(out, line_count(part.raw_body()));
    } else if ctype == "text" {
        out.push(b' ');
        number(out, line_count(part.raw_body()));
    }
    if extended {
        extension(out, part, true);
    }
    out.push(b')');
}
