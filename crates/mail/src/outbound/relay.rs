use std::net::SocketAddr;

use mail_send::{Credentials, SmtpClient};
use smtp_proto::EXT_START_TLS;
use tokio::io::{AsyncRead, AsyncWrite};
use tokio_rustls::TlsConnector;

use super::Outcome;
use super::config::{DeliveryConfig, Relay, RelayTls};
use super::route::Target;
use super::send::{Delivery, classify, transaction};

pub async fn target(relay: &Relay) -> Result<Target, Outcome> {
    let addresses: Vec<_> = tokio::net::lookup_host((relay.host.as_str(), relay.port))
        .await
        .map_err(|error| {
            Outcome::Temporary(format!(
                "the relay {} could not be looked up: {error}",
                relay.host
            ))
        })?
        .map(|address| address.ip())
        .collect();
    if addresses.is_empty() {
        return Err(Outcome::Temporary(format!(
            "the relay {} has no address",
            relay.host
        )));
    }
    Ok(Target {
        host: relay.host.clone(),
        addresses,
    })
}

async fn send_over<T: AsyncRead + AsyncWrite + Unpin>(
    mut client: SmtpClient<T>,
    config: &DeliveryConfig,
    relay: &Relay,
    delivery: &Delivery<'_>,
) -> Result<Vec<Outcome>, Outcome> {
    let capabilities = client
        .ehlo(&config.hostname)
        .await
        .map_err(|error| classify(&error))?;
    if let Some((username, password)) = &relay.login {
        let credentials = Credentials::new(username.as_str(), password.as_str());
        client
            .authenticate(&credentials, &capabilities)
            .await
            .map_err(|error| Outcome::Temporary(format!("the relay refused the login: {error}")))?;
    }
    let outcomes = transaction(&mut client, delivery).await;
    let _ = client.quit().await;
    Ok(outcomes)
}

async fn greeted<T: AsyncRead + AsyncWrite + Unpin>(
    client: &mut SmtpClient<T>,
) -> Result<(), Outcome> {
    let greeting = client.read().await.map_err(|error| classify(&error))?;
    if greeting.code == 220 {
        Ok(())
    } else {
        Err(Outcome::Temporary(format!(
            "{} {}",
            greeting.code, greeting.message
        )))
    }
}

pub async fn attempt(
    config: &DeliveryConfig,
    relay: &Relay,
    address: std::net::IpAddr,
    delivery: &Delivery<'_>,
) -> Result<Vec<Outcome>, Outcome> {
    let connector: TlsConnector = super::sts::connector(config).map_err(Outcome::Temporary)?;
    let client = SmtpClient::connect(SocketAddr::new(address, relay.port), config.connect_timeout)
        .await
        .map_err(|error| classify(&error))?;
    match relay.tls {
        RelayTls::Implicit => {
            let mut secure = client
                .into_tls(&connector, &relay.host)
                .await
                .map_err(|error| classify(&error))?;
            greeted(&mut secure).await?;
            send_over(secure, config, relay, delivery).await
        }
        RelayTls::StartTls => {
            let mut plain = client;
            greeted(&mut plain).await?;
            let capabilities = plain
                .ehlo(&config.hostname)
                .await
                .map_err(|error| classify(&error))?;
            if !capabilities.has_capability(EXT_START_TLS) {
                return Err(Outcome::Temporary(
                    "the relay does not offer STARTTLS, and the login is never sent unencrypted"
                        .to_owned(),
                ));
            }
            let secure = plain
                .start_tls(&connector, &relay.host)
                .await
                .map_err(|error| classify(&error))?;
            send_over(secure, config, relay, delivery).await
        }
    }
}
