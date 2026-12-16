use std::sync::Arc;

use tokio::sync::watch;
use tokio_rustls::TlsAcceptor;

use super::limits::Limits;
use crate::dns::Dns;

pub type KeyOpener = Arc<dyn Fn(&str) -> Option<String> + Send + Sync>;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    Inbound,
    Submission,
}

#[derive(Clone)]
pub struct Config {
    pub hostname: String,
    pub tls: Option<TlsAcceptor>,
    pub inbound: Limits,
    pub submission: Limits,
    pub dns: Dns,
    pub keys: KeyOpener,
    pub strict_helo: bool,
    pub messages_per_hour: u32,
    pub recipients_per_hour: u32,
}

impl Config {
    pub fn new(hostname: &str, dns: Dns, keys: KeyOpener) -> Self {
        Self {
            hostname: hostname.to_ascii_lowercase(),
            tls: None,
            inbound: Limits::inbound(),
            submission: Limits::submission(),
            dns,
            keys,
            strict_helo: true,
            messages_per_hour: 100,
            recipients_per_hour: 500,
        }
    }

    pub const fn limits(&self, role: Role) -> &Limits {
        match role {
            Role::Inbound => &self.inbound,
            Role::Submission => &self.submission,
        }
    }
}

#[derive(Clone)]
pub struct Shutdown(watch::Receiver<bool>);

pub fn shutdown_channel() -> (watch::Sender<bool>, Shutdown) {
    let (sender, receiver) = watch::channel(false);
    (sender, Shutdown(receiver))
}

impl Shutdown {
    pub fn is_requested(&self) -> bool {
        *self.0.borrow()
    }

    pub async fn wait(&mut self) {
        while !*self.0.borrow() {
            if self.0.changed().await.is_err() {
                break;
            }
        }
    }
}
