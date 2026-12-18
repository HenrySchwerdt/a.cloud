use std::time::Duration;

use crate::dns::Dns;
use crate::smtp::KeyOpener;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum RelayTls {
    Implicit,
    StartTls,
}

#[derive(Clone)]
pub struct Relay {
    pub host: String,
    pub port: u16,
    pub tls: RelayTls,
    pub login: Option<(String, String)>,
}

impl Relay {
    pub fn from_settings(
        stored: &acloud_core::mail::RelaySettings,
        keys: Option<&KeyOpener>,
    ) -> Self {
        let password = stored
            .password_sealed
            .as_deref()
            .and_then(|sealed| keys.and_then(|open| open(sealed)));
        let login = (!stored.username.is_empty())
            .then(|| password.map(|password| (stored.username.clone(), password)))
            .flatten();
        Self::new(&stored.host, stored.port, login)
    }

    pub fn new(host: &str, port: u16, login: Option<(String, String)>) -> Self {
        Self {
            host: host.trim_end_matches('.').to_ascii_lowercase(),
            port,
            tls: if port == IMPLICIT_TLS_PORT {
                RelayTls::Implicit
            } else {
                RelayTls::StartTls
            },
            login,
        }
    }
}

pub const IMPLICIT_TLS_PORT: u16 = 465;

#[derive(Clone)]
pub struct DeliveryConfig {
    pub hostname: String,
    pub dns: Dns,
    pub smtp_port: u16,
    pub connect_timeout: Duration,
    pub command_timeout: Duration,
    pub data_timeout: Duration,
    pub allow_local_addresses: bool,
    pub batch: i64,
    pub max_mx_hosts: usize,
    pub max_concurrent: usize,
    pub per_domain: usize,
    pub poll_interval: Duration,
    pub keys: Option<KeyOpener>,
    pub https_port: u16,
    pub tls_roots: Vec<rustls::pki_types::CertificateDer<'static>>,
    pub mta_sts: bool,
    pub relay: Option<Relay>,
}

impl DeliveryConfig {
    pub fn new(hostname: &str, dns: Dns) -> Self {
        Self {
            hostname: hostname.to_ascii_lowercase(),
            dns,
            smtp_port: 25,
            connect_timeout: Duration::from_secs(120),
            command_timeout: Duration::from_secs(120),
            data_timeout: Duration::from_secs(600),
            allow_local_addresses: false,
            batch: 50,
            max_mx_hosts: 5,
            max_concurrent: 20,
            per_domain: 2,
            poll_interval: Duration::from_secs(5),
            keys: None,
            https_port: 443,
            tls_roots: Vec::new(),
            mta_sts: true,
            relay: None,
        }
    }
}
