use super::lex::{Budget, Tok, lex_line};
use super::limits::Limits;
use super::parse::parse_command;
use super::utf7;

const REQUEST_BYTES: usize = 64 * 1024;

fn tokens_of(input: &[u8], limits: &Limits) -> Vec<Tok> {
    let mut tokens = Vec::new();
    let mut budget = Budget {
        remaining: REQUEST_BYTES,
    };
    for line in input.split(|&b| b == b'\n') {
        let line = line.strip_suffix(b"\r").unwrap_or(line);
        if lex_line(line, &mut tokens, &mut budget, limits.argument_bytes).is_err() {
            break;
        }
    }
    tokens
}

pub fn lex(input: &[u8]) -> usize {
    tokens_of(input, &Limits::default()).len()
}

pub fn command(prefix: &str, input: &[u8]) -> bool {
    let limits = Limits::default();
    let mut text = prefix.as_bytes().to_vec();
    text.extend_from_slice(input);
    let tokens = tokens_of(&text, &limits);
    parse_command(&tokens, &limits).is_ok()
}

pub fn mailbox_name(input: &str) -> bool {
    match utf7::decode(input) {
        Some(decoded) => utf7::encode(&decoded) == input,
        None => true,
    }
}
