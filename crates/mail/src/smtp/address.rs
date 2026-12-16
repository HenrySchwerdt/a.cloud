use acloud_core::mail::{ParsedAddress, parse_address};

use super::limits::MAX_ADDRESS_BYTES;

pub fn normalize(input: &str) -> Option<ParsedAddress> {
    if input.len() > MAX_ADDRESS_BYTES || !input.is_ascii() {
        return None;
    }
    let (local, domain) = input.rsplit_once('@')?;
    let domain = domain.strip_suffix('.').unwrap_or(domain);
    parse_address(&format!("{local}@{domain}")).ok()
}

pub fn without_tag(parsed: &ParsedAddress) -> ParsedAddress {
    let local = parsed
        .local
        .split_once('+')
        .map_or(parsed.local.as_str(), |(base, _)| base);
    ParsedAddress {
        local: local.to_owned(),
        domain: parsed.domain.clone(),
    }
}
