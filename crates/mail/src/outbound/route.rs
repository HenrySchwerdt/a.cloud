use std::net::{IpAddr, Ipv6Addr};

use mail_auth::{DnsError, Error, IpLookupStrategy};

use super::Outcome;
use super::config::DeliveryConfig;

pub struct Target {
    pub host: String,
    pub addresses: Vec<IpAddr>,
}

pub fn is_public(address: IpAddr) -> bool {
    match address {
        IpAddr::V4(v4) => {
            let [a, b, ..] = v4.octets();
            !(v4.is_loopback()
                || v4.is_unspecified()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_multicast()
                || (a == 100 && (64..128).contains(&b))
                || a == 0)
        }
        IpAddr::V6(v6) => {
            if let Some(mapped) = v6.to_ipv4_mapped() {
                return is_public(IpAddr::V4(mapped));
            }
            let first = v6.segments()[0];
            !(v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                || v6 == Ipv6Addr::LOCALHOST
                || (first & 0xfe00) == 0xfc00
                || (first & 0xffc0) == 0xfe80)
        }
    }
}

pub async fn targets(config: &DeliveryConfig, domain: &str) -> Result<Vec<Target>, Outcome> {
    let dns = &config.dns;
    let records = &*dns.records;
    let hosts = match dns.authenticator.mx_lookup(domain, Some(&records.mx)).await {
        Ok(set) => {
            let mut sorted: Vec<_> = set.records.iter().cloned().collect();
            sorted.sort_by_key(|mx| mx.preference);
            let names: Vec<String> = sorted
                .iter()
                .flat_map(|mx| {
                    mx.exchanges
                        .iter()
                        .map(|host| host.trim_end_matches('.').to_owned())
                })
                .collect();
            if names.iter().all(String::is_empty) {
                return Err(Outcome::Permanent(
                    "the domain does not accept mail".to_owned(),
                ));
            }
            names
        }
        Err(Error::Dns(DnsError::RecordNotFound(_))) => vec![domain.to_owned()],
        Err(error) => {
            return Err(Outcome::Temporary(format!(
                "the mail exchangers could not be looked up: {error}"
            )));
        }
    };
    let mut found = Vec::new();
    for host in hosts.into_iter().take(config.max_mx_hosts) {
        let lookup = dns
            .authenticator
            .ip_lookup(
                &host,
                IpLookupStrategy::Ipv4thenIpv6,
                4,
                Some(&records.ipv4),
                Some(&records.ipv6),
            )
            .await;
        let addresses: Vec<IpAddr> = lookup
            .unwrap_or_default()
            .into_iter()
            .filter(|address| config.allow_local_addresses || is_public(*address))
            .collect();
        if !addresses.is_empty() {
            found.push(Target { host, addresses });
        }
    }
    if found.is_empty() {
        return Err(Outcome::Temporary(
            "no usable address for the mail exchangers".to_owned(),
        ));
    }
    Ok(found)
}
