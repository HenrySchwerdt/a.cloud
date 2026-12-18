use axum::http::header;
use axum::http::{Extensions, HeaderMap, StatusCode, Version};
use tower_http::compression::CompressionLayer;
use tower_http::compression::predicate::{Predicate, SizeAbove};

const MINIMUM_BYTES: u64 = 256;

fn is_text_response(_: StatusCode, _: Version, headers: &HeaderMap, _: &Extensions) -> bool {
    headers
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| {
            (value.starts_with("text/") && !value.starts_with("text/event-stream"))
                || value.starts_with("application/json")
                || value.starts_with("application/xml")
                || value.starts_with("application/javascript")
                || value.starts_with("image/svg+xml")
        })
}

pub fn compression() -> CompressionLayer<impl Predicate> {
    CompressionLayer::new().compress_when(SizeAbove::new(MINIMUM_BYTES).and(is_text_response))
}
