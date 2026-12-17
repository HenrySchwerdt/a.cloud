use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use acloud_core::mail::StsPolicy;
use acloud_core::secret::unix_now;
use mail_auth::mta_sts::MtaStsRecord;
use mail_auth::{DnsError, Error, IpLookupStrategy};
use rustls::RootCertStore;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::time::timeout;
use tokio_rustls::TlsConnector;

use super::config::DeliveryConfig;
use super::policy::{self, Mode, Policy};
use super::route::is_public;

const MAX_BODY: usize = 64 * 1024;
const MAX_HEAD: usize = 8 * 1024;
const FETCH_TIMEOUT: Duration = Duration::from_secs(30);

pub fn connector(config: &DeliveryConfig) -> Result<TlsConnector, String> {
    let mut roots = RootCertStore::empty();
    for certificate in rustls_native_certs::load_native_certs().certs {
        let _ = roots.add(certificate);
    }
    for extra in &config.tls_roots {
        roots
            .add(extra.clone())
            .map_err(|error| error.to_string())?;
    }
    let provider = Arc::new(rustls::crypto::aws_lc_rs::default_provider());
    let client = rustls::ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(|error| error.to_string())?
        .with_root_certificates(roots)
        .with_no_client_auth();
    Ok(TlsConnector::from(Arc::new(client)))
}

async fn fetch(config: &DeliveryConfig, domain: &str) -> Option<String> {
    let host = format!("mta-sts.{domain}");
    let records = &*config.dns.records;
    let addresses = config
        .dns
        .authenticator
        .ip_lookup(
            &host,
            IpLookupStrategy::Ipv4thenIpv6,
            2,
            Some(&records.ipv4),
            Some(&records.ipv6),
        )
        .await
        .ok()?;
    let address = addresses
        .into_iter()
        .find(|ip| config.allow_local_addresses || is_public(*ip))?;
    let tls = connector(config).ok()?;
    let body = timeout(
        FETCH_TIMEOUT,
        get(&tls, &host, SocketAddr::new(address, config.https_port)),
    )
    .await
    .ok()??;
    Some(body)
}

async fn get(tls: &TlsConnector, host: &str, address: SocketAddr) -> Option<String> {
    let stream = TcpStream::connect(address).await.ok()?;
    let name = rustls::pki_types::ServerName::try_from(host.to_owned()).ok()?;
    let mut stream = tls.connect(name, stream).await.ok()?;
    let request = format!(
        "GET /.well-known/mta-sts.txt HTTP/1.0\r\nHost: {host}\r\nAccept: text/plain\r\nConnection: close\r\n\r\n"
    );
    stream.write_all(request.as_bytes()).await.ok()?;
    let mut data = Vec::new();
    let mut chunk = [0_u8; 4096];
    loop {
        let read = stream.read(&mut chunk).await.unwrap_or(0);
        if read == 0 {
            break;
        }
        data.extend_from_slice(&chunk[..read]);
        if data.len() > MAX_BODY + MAX_HEAD {
            return None;
        }
    }
    let split = data.windows(4).position(|window| window == b"\r\n\r\n")?;
    let head = String::from_utf8_lossy(&data[..split]);
    let status = head.lines().next()?;
    if !(status.starts_with("HTTP/1.0 200") || status.starts_with("HTTP/1.1 200")) {
        return None;
    }
    let body = &data[split + 4..];
    if body.len() > MAX_BODY {
        return None;
    }
    String::from_utf8(body.to_vec()).ok()
}

fn active(stored: &StsPolicy) -> Option<Policy> {
    Some(Policy {
        mode: Mode::parse(&stored.mode)?,
        mx: stored.mx.clone(),
        max_age: stored.max_age,
    })
}

pub async fn policy_for(
    cloud: &acloud_core::Cloud,
    config: &DeliveryConfig,
    domain: &str,
) -> Option<Policy> {
    let cached = cloud
        .mail
        .sts_policy(domain)
        .await
        .ok()
        .flatten()
        .filter(StsPolicy::is_fresh);
    let name = format!("_mta-sts.{domain}");
    let record = config
        .dns
        .authenticator
        .txt_lookup::<MtaStsRecord>(name.as_str(), Some(&config.dns.records.txt))
        .await;
    let announced = match record {
        Ok(found) => Some(found.id.clone()),
        Err(Error::Dns(DnsError::RecordNotFound(_) | DnsError::InvalidRecordType)) | Err(_) => None,
    };
    if let (Some(stored), Some(id)) = (&cached, &announced)
        && stored.policy_id == *id
    {
        return active(stored);
    }
    let Some(id) = announced else {
        return cached.as_ref().and_then(active);
    };
    let fetched = fetch(config, domain)
        .await
        .and_then(|text| policy::parse(&text));
    let Some(fetched) = fetched else {
        return cached.as_ref().and_then(active);
    };
    let stored = StsPolicy {
        domain: domain.to_owned(),
        policy_id: id,
        mode: fetched.mode.as_str().to_owned(),
        mx: fetched.mx.clone(),
        max_age: fetched.max_age,
        fetched_at: unix_now(),
    };
    if let Err(error) = cloud.mail.store_sts_policy(&stored).await {
        tracing::warn!(%error, domain, "an MTA-STS policy could not be cached");
    }
    Some(fetched)
}
