use std::fmt::Write as _;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Status {
    Ok,
    No,
    Bad,
}

impl Status {
    pub const fn word(self) -> &'static str {
        match self {
            Self::Ok => "OK",
            Self::No => "NO",
            Self::Bad => "BAD",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Reply {
    pub status: Status,
    pub code: Option<String>,
    pub text: String,
}

impl Reply {
    pub fn ok(text: &str) -> Self {
        Self::build(Status::Ok, None, text)
    }

    pub fn ok_code(code: impl Into<String>, text: &str) -> Self {
        Self::build(Status::Ok, Some(code.into()), text)
    }

    pub fn no(text: &str) -> Self {
        Self::build(Status::No, None, text)
    }

    pub fn no_code(code: &str, text: &str) -> Self {
        Self::build(Status::No, Some(code.to_owned()), text)
    }

    pub fn bad(text: &str) -> Self {
        Self::build(Status::Bad, None, text)
    }

    fn build(status: Status, code: Option<String>, text: &str) -> Self {
        Self {
            status,
            code,
            text: clean_text(text),
        }
    }

    pub fn write(&self, out: &mut Vec<u8>, tag: &str) {
        out.extend_from_slice(tag.as_bytes());
        out.push(b' ');
        self.write_body(out);
    }

    pub fn write_untagged(&self, out: &mut Vec<u8>) {
        out.extend_from_slice(b"* ");
        self.write_body(out);
    }

    fn write_body(&self, out: &mut Vec<u8>) {
        out.extend_from_slice(self.status.word().as_bytes());
        if let Some(code) = &self.code {
            out.extend_from_slice(b" [");
            out.extend_from_slice(code.as_bytes());
            out.push(b']');
        }
        out.push(b' ');
        out.extend_from_slice(self.text.as_bytes());
        out.extend_from_slice(b"\r\n");
    }
}

pub fn clean_text(text: &str) -> String {
    let cleaned: String = text
        .chars()
        .map(|c| {
            if c.is_control() || !c.is_ascii() {
                ' '
            } else {
                c
            }
        })
        .take(200)
        .collect();
    if cleaned.trim().is_empty() {
        "done".to_owned()
    } else {
        cleaned
    }
}

pub fn untagged(out: &mut Vec<u8>, line: &str) {
    out.extend_from_slice(b"* ");
    out.extend_from_slice(line.as_bytes());
    out.extend_from_slice(b"\r\n");
}

pub fn untagged_ok_code(out: &mut Vec<u8>, code: &str, text: &str) {
    Reply::ok_code(code, text).write_untagged(out);
}

fn needs_literal(bytes: &[u8], allow_utf8: bool) -> bool {
    bytes.len() > 1000
        || bytes
            .iter()
            .any(|&b| b == b'\r' || b == b'\n' || b == 0 || (!allow_utf8 && b >= 0x80))
}

pub fn string(out: &mut Vec<u8>, bytes: &[u8]) {
    if needs_literal(bytes, false) {
        let _ = write!(AsciiSink(out), "{{{}}}\r\n", bytes.len());
        out.extend_from_slice(bytes);
        return;
    }
    out.push(b'"');
    for &byte in bytes {
        if byte == b'"' || byte == b'\\' {
            out.push(b'\\');
        }
        out.push(byte);
    }
    out.push(b'"');
}

pub fn nstring(out: &mut Vec<u8>, bytes: Option<&[u8]>) {
    match bytes {
        Some(bytes) => string(out, bytes),
        None => out.extend_from_slice(b"NIL"),
    }
}

pub fn literal(out: &mut Vec<u8>, bytes: &[u8]) {
    let _ = write!(AsciiSink(out), "{{{}}}\r\n", bytes.len());
    out.extend_from_slice(bytes);
}

pub fn number(out: &mut Vec<u8>, value: impl std::fmt::Display) {
    let _ = write!(AsciiSink(out), "{value}");
}

pub struct AsciiSink<'a>(pub &'a mut Vec<u8>);

impl std::fmt::Write for AsciiSink<'_> {
    fn write_str(&mut self, text: &str) -> std::fmt::Result {
        self.0.extend_from_slice(text.as_bytes());
        Ok(())
    }
}

pub fn flag_list(out: &mut Vec<u8>, flags: &[String]) {
    out.push(b'(');
    for (position, flag) in flags.iter().enumerate() {
        if position > 0 {
            out.push(b' ');
        }
        out.extend_from_slice(flag.as_bytes());
    }
    out.push(b')');
}

pub fn encode_2047(text: &str) -> String {
    if text.is_ascii() {
        return text.to_owned();
    }
    let mut words = Vec::new();
    let mut current = String::new();
    for c in text.chars() {
        if current.len() + c.len_utf8() > 30 {
            words.push(std::mem::take(&mut current));
        }
        current.push(c);
    }
    if !current.is_empty() {
        words.push(current);
    }
    words
        .iter()
        .map(|word| format!("=?utf-8?B?{}?=", base64_standard(word.as_bytes())))
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn base64_standard(bytes: &[u8]) -> String {
    use base64::Engine as _;
    base64::engine::general_purpose::STANDARD.encode(bytes)
}
