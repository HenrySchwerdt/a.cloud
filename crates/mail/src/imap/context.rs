use std::collections::HashMap;
use std::net::{IpAddr, Ipv6Addr};
use std::sync::{Arc, Mutex, Once, PoisonError};
use std::time::Duration;

use acloud_core::Cloud;
use acloud_core::mail::{MailChange, MailListener};
use rustls::ServerConfig;
use tokio::sync::{Semaphore, broadcast};

use super::conn::LITERAL_UNIT;
use super::limits::Limits;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TlsMode {
    Implicit,
    StartTls,
}

pub struct Inner {
    pub cloud: Cloud,
    pub tls: Arc<ServerConfig>,
    pub mode: TlsMode,
    pub limits: Arc<Limits>,
    pub literal_pool: Arc<Semaphore>,
    pub hub: broadcast::Sender<MailChange>,
    hub_started: Once,
    ips: Mutex<HashMap<IpAddr, usize>>,
    users: Mutex<HashMap<i64, usize>>,
}

#[derive(Clone)]
pub struct ImapContext {
    pub inner: Arc<Inner>,
}

impl std::ops::Deref for ImapContext {
    type Target = Inner;

    fn deref(&self) -> &Inner {
        &self.inner
    }
}

pub struct IpSlot {
    ctx: ImapContext,
    key: IpAddr,
}

pub struct UserSlot {
    ctx: ImapContext,
    user_id: i64,
}

fn address_key(address: IpAddr) -> IpAddr {
    match address {
        IpAddr::V6(v6) => {
            let [a, b, c, d, ..] = v6.segments();
            IpAddr::V6(Ipv6Addr::new(a, b, c, d, 0, 0, 0, 0))
        }
        other => other,
    }
}

impl ImapContext {
    pub fn new(cloud: Cloud, tls: Arc<ServerConfig>, mode: TlsMode) -> Self {
        Self::with_limits(cloud, tls, mode, Limits::default())
    }

    pub fn with_limits(
        cloud: Cloud,
        tls: Arc<ServerConfig>,
        mode: TlsMode,
        limits: Limits,
    ) -> Self {
        let units = limits.literal_memory_bytes / LITERAL_UNIT;
        let (hub, _) = broadcast::channel(4096);
        Self {
            inner: Arc::new(Inner {
                cloud,
                tls,
                mode,
                limits: Arc::new(limits),
                literal_pool: Arc::new(Semaphore::new(units.max(1))),
                hub,
                hub_started: Once::new(),
                ips: Mutex::default(),
                users: Mutex::default(),
            }),
        }
    }

    pub fn start_hub(&self) {
        self.hub_started.call_once(|| {
            let db = self.cloud.db.clone();
            let hub = self.hub.clone();
            tokio::spawn(async move {
                while !db.is_closed() {
                    if let Ok(mut listener) = MailListener::connect(&db).await {
                        let _ = hub.send(MailChange {
                            user_id: 0,
                            mailbox_id: 0,
                            modseq: 0,
                        });
                        while let Ok(change) = listener.recv().await {
                            let _ = hub.send(change);
                        }
                    }
                    tokio::time::sleep(Duration::from_secs(1)).await;
                }
            });
        });
    }

    pub fn claim_ip(&self, peer: IpAddr) -> Option<IpSlot> {
        let key = address_key(peer);
        let mut ips = self.ips.lock().unwrap_or_else(PoisonError::into_inner);
        let count = ips.entry(key).or_insert(0);
        if *count >= self.limits.connections_per_ip {
            return None;
        }
        *count += 1;
        Some(IpSlot {
            ctx: self.clone(),
            key,
        })
    }

    pub fn claim_user(&self, user_id: i64) -> Option<UserSlot> {
        let mut users = self.users.lock().unwrap_or_else(PoisonError::into_inner);
        let count = users.entry(user_id).or_insert(0);
        if *count >= self.limits.connections_per_user {
            return None;
        }
        *count += 1;
        Some(UserSlot {
            ctx: self.clone(),
            user_id,
        })
    }
}

impl Drop for IpSlot {
    fn drop(&mut self) {
        let mut ips = self.ctx.ips.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(count) = ips.get_mut(&self.key) {
            *count = count.saturating_sub(1);
            if *count == 0 {
                ips.remove(&self.key);
            }
        }
    }
}

impl Drop for UserSlot {
    fn drop(&mut self) {
        let mut users = self
            .ctx
            .users
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        if let Some(count) = users.get_mut(&self.user_id) {
            *count = count.saturating_sub(1);
            if *count == 0 {
                users.remove(&self.user_id);
            }
        }
    }
}
