use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use smtp_proto::Request;

use super::headers::has_bare_newline;
use super::sasl::split_plain;
use super::scanner::{DataScanner, Fed};
use super::session::Session;

pub struct Framed {
    pub message: Option<Vec<u8>>,
    pub used: usize,
    pub too_big: bool,
}

pub fn command(line: &[u8]) -> bool {
    if !Session::is_clean(line) {
        return false;
    }
    match Request::parse(&mut line.iter()) {
        Ok(request) => {
            let owned = request.into_owned();
            let _ = owned.name();
            true
        }
        Err(error) => {
            let _ = Session::parse_error(&error);
            false
        }
    }
}

pub fn data(input: &[u8], chunk: usize, limit: usize) -> Framed {
    let mut scanner = DataScanner::new(limit);
    let mut offset = 0;
    for piece in input.chunks(chunk.max(1)) {
        match scanner.feed(piece) {
            Fed::More => offset += piece.len(),
            Fed::Done { used, message } => {
                return Framed {
                    message: Some(message),
                    used: offset + used,
                    too_big: false,
                };
            }
            Fed::TooBig { used } => {
                return Framed {
                    message: None,
                    used: offset + used,
                    too_big: true,
                };
            }
        }
    }
    Framed {
        message: None,
        used: input.len(),
        too_big: false,
    }
}

pub fn bare_newline(message: &[u8]) -> bool {
    has_bare_newline(message)
}

pub fn sasl_plain(response: &[u8]) -> bool {
    let Ok(decoded) = STANDARD.decode(response) else {
        return false;
    };
    split_plain(&decoded).is_ok()
}

pub fn sasl_login(response: &[u8]) -> bool {
    STANDARD
        .decode(response)
        .is_ok_and(|bytes| String::from_utf8(bytes).is_ok())
}

pub fn sasl_plain_raw(decoded: &[u8]) -> bool {
    split_plain(decoded).is_ok()
}
