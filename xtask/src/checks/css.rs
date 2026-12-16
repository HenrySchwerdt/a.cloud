pub fn comment_offsets(text: &str) -> Vec<usize> {
    let bytes = text.as_bytes();
    let mut found = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        i = match bytes[i] {
            b'/' if bytes.get(i + 1) == Some(&b'*') => {
                found.push(i);
                skip_block_comment(bytes, i)
            }
            b'"' | b'\'' => skip_string(bytes, i),
            b'u' | b'U' if starts_unquoted_url(bytes, i) => skip_unquoted_url(bytes, i),
            _ => i + 1,
        };
    }
    found
}

fn skip_block_comment(bytes: &[u8], start: usize) -> usize {
    let mut i = start + 2;
    while i + 1 < bytes.len() {
        if bytes[i] == b'*' && bytes[i + 1] == b'/' {
            return i + 2;
        }
        i += 1;
    }
    bytes.len()
}

fn skip_string(bytes: &[u8], start: usize) -> usize {
    let quote = bytes[start];
    let mut i = start + 1;
    while i < bytes.len() {
        match bytes[i] {
            b'\\' => i += 2,
            b'\n' => return i,
            b if b == quote => return i + 1,
            _ => i += 1,
        }
    }
    bytes.len()
}

fn starts_unquoted_url(bytes: &[u8], i: usize) -> bool {
    let word_before = i > 0 && (bytes[i - 1].is_ascii_alphanumeric() || bytes[i - 1] == b'-');
    if word_before
        || !bytes[i..]
            .get(..4)
            .is_some_and(|w| w.eq_ignore_ascii_case(b"url("))
    {
        return false;
    }
    let next = bytes[i + 4..].iter().find(|b| !b.is_ascii_whitespace());
    !matches!(next, Some(b'"' | b'\''))
}

fn skip_unquoted_url(bytes: &[u8], start: usize) -> usize {
    let mut i = start + 4;
    while i < bytes.len() {
        match bytes[i] {
            b'\\' => i += 2,
            b')' => return i + 1,
            _ => i += 1,
        }
    }
    bytes.len()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn block_comments_are_found() {
        assert_eq!(comment_offsets("a{}/* x */b{}/* y"), [3, 13]);
    }

    #[test]
    fn slashes_in_strings_and_urls_are_not_comments() {
        let css = "a{background:url(//cdn.example/x.png);content:\"/* no */\";b:url( 'http://x' );c:'/*'}";
        assert!(comment_offsets(css).is_empty());
    }

    #[test]
    fn double_slash_is_not_a_css_comment() {
        assert!(comment_offsets("a{b:c}//d\n").is_empty());
    }

    #[test]
    fn identifiers_ending_in_url_do_not_start_a_url() {
        assert_eq!(comment_offsets("a{b:curl(/* x */)}"), [9]);
    }
}
