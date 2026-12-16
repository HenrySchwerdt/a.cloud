pub fn split(raw: &[u8]) -> (&[u8], &[u8]) {
    if let Some(body) = raw.strip_prefix(b"\r\n") {
        return (&[], body);
    }
    match raw.windows(4).position(|window| window == b"\r\n\r\n") {
        Some(at) => (&raw[..at + 2], &raw[at + 4..]),
        None => (raw, &[]),
    }
}

pub fn fields(head: &[u8]) -> Vec<&[u8]> {
    let mut fields = Vec::new();
    let mut start = 0;
    let mut cursor = 0;
    while cursor < head.len() {
        let end = head[cursor..]
            .iter()
            .position(|byte| *byte == b'\n')
            .map_or(head.len(), |at| cursor + at + 1);
        let continues = head
            .get(end)
            .is_some_and(|next| *next == b' ' || *next == b'\t');
        cursor = end;
        if !continues {
            fields.push(&head[start..cursor]);
            start = cursor;
        }
    }
    fields
}

pub fn name_of(field: &[u8]) -> String {
    let end = field.iter().position(|b| *b == b':').unwrap_or(field.len());
    String::from_utf8_lossy(&field[..end])
        .trim()
        .to_ascii_lowercase()
}

pub fn count(raw: &[u8], name: &str) -> usize {
    let (head, _) = split(raw);
    fields(head)
        .iter()
        .filter(|field| name_of(field) == name)
        .count()
}

pub fn strip(raw: &[u8], drop: impl Fn(&str) -> bool) -> Vec<u8> {
    let (head, body) = split(raw);
    let mut out = Vec::with_capacity(raw.len());
    for field in fields(head) {
        if !drop(&name_of(field)) {
            out.extend_from_slice(field);
        }
    }
    out.extend_from_slice(b"\r\n");
    out.extend_from_slice(body);
    out
}

pub fn prepend(raw: &[u8], lines: &[String]) -> Vec<u8> {
    let mut out = Vec::with_capacity(raw.len() + 512);
    for line in lines {
        out.extend_from_slice(line.as_bytes());
    }
    out.extend_from_slice(raw);
    out
}

pub fn has_bare_newline(data: &[u8]) -> bool {
    data.iter().enumerate().any(|(at, byte)| match byte {
        b'\n' => at == 0 || data[at - 1] != b'\r',
        b'\r' => data.get(at + 1) != Some(&b'\n'),
        _ => false,
    })
}

pub fn first_value(raw: &[u8], name: &str) -> Option<String> {
    let (head, _) = split(raw);
    fields(head)
        .into_iter()
        .find(|field| name_of(field) == name)
        .and_then(|field| {
            let colon = field.iter().position(|b| *b == b':')?;
            let text = String::from_utf8_lossy(&field[colon + 1..]);
            Some(text.split_whitespace().collect::<Vec<_>>().join(" "))
        })
}

pub const TERMINATOR: &[u8] = b"\r\n.\r\n";
pub const TERMINATOR_PRIME: &[u8] = b"\r\n";

pub fn find_terminator(window: &[u8]) -> Option<usize> {
    window
        .windows(TERMINATOR.len())
        .position(|candidate| candidate == TERMINATOR)
}

pub fn unstuff(message: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(message.len());
    let mut at_line_start = true;
    let mut previous = 0_u8;
    for byte in message {
        if at_line_start && *byte == b'.' {
            at_line_start = false;
            previous = *byte;
            continue;
        }
        at_line_start = previous == b'\r' && *byte == b'\n';
        out.push(*byte);
        previous = *byte;
    }
    out
}
