use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use mail_auth::dkim::DomainKey;
use mail_auth::dkim::generate::DkimKeyPair;
use mail_auth::dmarc::DmarcRecord;
use mail_auth::spf::SpfRecord;
use mail_auth::{DnsError, Error};

use crate::dns::Dns;

const KEY_BITS: usize = 2048;

pub struct DkimKey {
    pub pem: String,
    pub public_key: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DnsRecord {
    pub purpose: &'static str,
    pub name: String,
    pub kind: &'static str,
    pub value: String,
    pub priority: Option<u16>,
    pub keep_until: Option<i64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum State {
    Found,
    Missing,
    Unknown,
}

pub fn generate_dkim() -> Result<DkimKey, String> {
    let pair = DkimKeyPair::generate_rsa(KEY_BITS).map_err(|error| error.to_string())?;
    let body = STANDARD.encode(pair.private_key());
    let kind = "RSA PRIVATE KEY";
    let mut pem = format!("-----BEGIN {kind}-----\n");
    for line in body.as_bytes().chunks(64) {
        pem.push_str(&String::from_utf8_lossy(line));
        pem.push('\n');
    }
    pem.push_str(&format!("-----END {kind}-----\n"));
    Ok(DkimKey {
        pem,
        public_key: pair.encoded_public_key(),
    })
}

pub fn records(
    domain: &str,
    hostname: &str,
    selector: Option<&str>,
    public_key: Option<&str>,
    retired: &[(String, String, i64)],
) -> Vec<DnsRecord> {
    let mut records = vec![
        DnsRecord {
            purpose: "mx",
            name: domain.to_owned(),
            kind: "MX",
            value: format!("{hostname}."),
            priority: Some(10),
            keep_until: None,
        },
        DnsRecord {
            purpose: "spf",
            name: domain.to_owned(),
            kind: "TXT",
            value: "v=spf1 mx -all".to_owned(),
            priority: None,
            keep_until: None,
        },
    ];
    if let (Some(selector), Some(public_key)) = (selector, public_key) {
        records.push(DnsRecord {
            purpose: "dkim",
            name: format!("{selector}._domainkey.{domain}"),
            kind: "TXT",
            value: format!("v=DKIM1; k=rsa; p={public_key}"),
            priority: None,
            keep_until: None,
        });
    }
    for (old_selector, old_key, keep_until) in retired {
        records.push(DnsRecord {
            purpose: "dkim-retired",
            name: format!("{old_selector}._domainkey.{domain}"),
            value: format!("v=DKIM1; k=rsa; p={old_key}"),
            kind: "TXT",
            priority: None,
            keep_until: Some(*keep_until),
        });
    }
    records.push(DnsRecord {
        purpose: "dmarc",
        name: format!("_dmarc.{domain}"),
        kind: "TXT",
        value: format!("v=DMARC1; p=none; rua=mailto:postmaster@{domain}"),
        priority: None,
        keep_until: None,
    });
    records
}

fn state<T>(result: Result<T, Error>) -> State {
    match result {
        Ok(_) => State::Found,
        Err(Error::Dns(DnsError::RecordNotFound(_) | DnsError::InvalidRecordType)) => {
            State::Missing
        }
        Err(_) => State::Unknown,
    }
}

pub async fn check(dns: &Dns, hostname: &str, records: &[DnsRecord]) -> Vec<State> {
    let authenticator = &dns.authenticator;
    let cache = &*dns.records;
    let mut states = Vec::with_capacity(records.len());
    for record in records {
        let found = match record.purpose {
            "mx" => match authenticator
                .mx_lookup(record.name.as_str(), Some(&cache.mx))
                .await
            {
                Ok(set) => {
                    let wanted = hostname.to_ascii_lowercase();
                    let listed = set.records.iter().any(|mx| {
                        mx.exchanges
                            .iter()
                            .any(|host| host.trim_end_matches('.') == wanted)
                    });
                    if listed { State::Found } else { State::Missing }
                }
                Err(error) => state::<()>(Err(error)),
            },
            "spf" => state(
                authenticator
                    .txt_lookup::<SpfRecord>(record.name.as_str(), Some(&cache.txt))
                    .await,
            ),
            "dkim" | "dkim-retired" => state(
                authenticator
                    .txt_lookup::<DomainKey>(record.name.as_str(), Some(&cache.txt))
                    .await,
            ),
            _ => state(
                authenticator
                    .txt_lookup::<DmarcRecord>(record.name.as_str(), Some(&cache.txt))
                    .await,
            ),
        };
        states.push(found);
    }
    states
}

pub fn public_key_of(pem: &str) -> Option<String> {
    use mail_auth::crypto::{RsaKey, Sha256};
    use rustls::pki_types::pem::PemObject;
    let der = rustls::pki_types::PrivateKeyDer::from_pem_slice(pem.as_bytes()).ok()?;
    let key = RsaKey::<Sha256>::from_key_der(der).ok()?;
    Some(STANDARD.encode(key.public_key()))
}
