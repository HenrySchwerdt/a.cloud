use std::time::Duration;

use acloud_core::Cloud;
use mail_auth::crypto::{RsaKey, Sha256};
use mail_auth::dkim::DkimSigner;
use mail_auth::headers::HeaderWriter;
use rustls::pki_types::PrivateKeyDer;
use rustls::pki_types::pem::{self, PemObject};

use crate::smtp::KeyOpener;

const SIGNED: [&str; 16] = [
    "From",
    "To",
    "Cc",
    "Reply-To",
    "Subject",
    "Date",
    "Message-ID",
    "In-Reply-To",
    "References",
    "MIME-Version",
    "Content-Type",
    "Sender",
    "From",
    "To",
    "Subject",
    "Date",
];
const LIFETIME: Duration = Duration::from_secs(7 * 86_400);

pub enum Signing {
    Signed(Vec<u8>),
    NoKey,
    Failed(String),
}

pub async fn sign(cloud: &Cloud, keys: &KeyOpener, domain: &str, raw: &[u8]) -> Signing {
    let Ok(domains) = cloud.mail.domains().await else {
        return Signing::Failed("the domains could not be read".to_owned());
    };
    let Some(found) = domains
        .into_iter()
        .find(|d| d.is_enabled && d.name == domain)
    else {
        return Signing::NoKey;
    };
    let (Some(selector), Some(sealed)) = (found.dkim_selector, found.dkim_key_sealed) else {
        return Signing::NoKey;
    };
    let Some(pem) = keys(&sealed) else {
        return Signing::Failed("the DKIM key could not be opened".to_owned());
    };
    match signature(&pem, domain, &selector, raw) {
        Ok(header) => {
            let mut signed = header.into_bytes();
            signed.extend_from_slice(raw);
            Signing::Signed(signed)
        }
        Err(reason) => Signing::Failed(reason),
    }
}

fn signature(pem: &str, domain: &str, selector: &str, raw: &[u8]) -> Result<String, String> {
    let der = PrivateKeyDer::from_pem_slice(pem.as_bytes()).map_err(|error| match error {
        pem::Error::NoItemsFound => "the DKIM key file holds no key".to_owned(),
        other => other.to_string(),
    })?;
    let key = RsaKey::<Sha256>::from_key_der(der).map_err(|error| error.to_string())?;
    let signature = DkimSigner::from_key(key)
        .domain(domain)
        .selector(selector)
        .headers(SIGNED)
        .expiration(LIFETIME)
        .sign(raw)
        .map_err(|error| error.to_string())?;
    Ok(signature.to_header())
}
