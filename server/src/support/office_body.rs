use std::io::Read;

use axum::body::Bytes;
use axum::http::{HeaderMap, header};
use flate2::read::GzDecoder;
use serde::de::DeserializeOwned;

use crate::http::{Failure, Result};
use crate::support::office::MAX_MODEL_BYTES;

fn refused(error: &dyn std::fmt::Display) -> Failure {
    tracing::warn!(%error, "an office request body was refused");
    Failure::invalid("body", "invalid_body")
}

fn is_gzip(headers: &HeaderMap) -> bool {
    headers
        .get(header::CONTENT_ENCODING)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.trim().eq_ignore_ascii_case("gzip"))
}

pub fn parse<T: DeserializeOwned>(headers: &HeaderMap, body: &Bytes) -> Result<T> {
    if !is_gzip(headers) {
        return serde_json::from_slice(body).map_err(|error| refused(&error));
    }
    let mut plain = Vec::new();
    GzDecoder::new(body.as_ref())
        .take(MAX_MODEL_BYTES + 1)
        .read_to_end(&mut plain)
        .map_err(|error| refused(&error))?;
    if plain.len() as u64 > MAX_MODEL_BYTES {
        return Err(laravel::abort_with(413, "too_large").into());
    }
    serde_json::from_slice(&plain).map_err(|error| refused(&error))
}

pub fn require_revision(revision: &str) -> Result<()> {
    if revision.is_empty() || revision.len() > 200 {
        return Err(Failure::invalid("revision", "required"));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use super::*;

    fn zipped(bytes: &[u8]) -> Bytes {
        let mut encoder =
            flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
        encoder.write_all(bytes).expect("write");
        Bytes::from(encoder.finish().expect("finish"))
    }

    fn gzip_header() -> HeaderMap {
        let mut headers = HeaderMap::new();
        headers.insert(header::CONTENT_ENCODING, "gzip".parse().expect("value"));
        headers
    }

    #[test]
    fn plain_and_gzip_bodies_parse_to_the_same_value() {
        let json = br#"{"revision":"r1","isCheckpoint":false}"#;
        let plain: serde_json::Value =
            parse(&HeaderMap::new(), &Bytes::from_static(json)).expect("plain");
        let packed: serde_json::Value = parse(&gzip_header(), &zipped(json)).expect("gzip");
        assert_eq!(plain, packed);
    }

    #[test]
    fn a_gzip_header_over_plain_bytes_is_refused() {
        let result: Result<serde_json::Value> =
            parse(&gzip_header(), &Bytes::from_static(b"{}"));
        assert!(result.is_err());
    }

    #[test]
    fn a_gzip_body_that_unpacks_past_the_model_limit_is_refused() {
        let bomb = zipped(&vec![b' '; MAX_MODEL_BYTES as usize + 16]);
        let result: Result<serde_json::Value> = parse(&gzip_header(), &bomb);
        assert!(result.is_err());
    }
}
