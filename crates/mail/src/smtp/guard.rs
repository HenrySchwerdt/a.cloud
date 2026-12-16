use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, Instant};

const WINDOW: Duration = Duration::from_secs(86_400);

pub fn source_key(address: IpAddr) -> String {
    acloud_core::address_key(&address.to_string())
}

struct Abuse {
    count: usize,
    since: Instant,
    banned_until: Option<Instant>,
}

#[derive(Default)]
struct State {
    connections: HashMap<String, usize>,
    total: usize,
    abuse: HashMap<String, Abuse>,
}

#[derive(Clone, Default)]
pub struct Guard {
    state: Arc<Mutex<State>>,
}

pub struct Admission {
    guard: Guard,
    key: String,
}

impl Drop for Admission {
    fn drop(&mut self) {
        let mut state = self
            .guard
            .state
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        state.total = state.total.saturating_sub(1);
        if let Some(count) = state.connections.get_mut(&self.key) {
            *count = count.saturating_sub(1);
            if *count == 0 {
                state.connections.remove(&self.key);
            }
        }
    }
}

impl Guard {
    pub fn admit(&self, address: IpAddr, total: usize, per_ip: usize) -> Option<Admission> {
        let key = source_key(address);
        let mut state = self.state.lock().unwrap_or_else(PoisonError::into_inner);
        if state.total >= total || state.connections.get(&key).copied().unwrap_or(0) >= per_ip {
            return None;
        }
        if state
            .abuse
            .get(&key)
            .and_then(|abuse| abuse.banned_until)
            .is_some_and(|until| until > Instant::now())
        {
            return None;
        }
        state.total += 1;
        *state.connections.entry(key.clone()).or_default() += 1;
        drop(state);
        Some(Admission {
            guard: self.clone(),
            key,
        })
    }

    pub fn abuse(&self, address: IpAddr, limit: usize, ban: Duration) {
        let key = source_key(address);
        let mut state = self.state.lock().unwrap_or_else(PoisonError::into_inner);
        let now = Instant::now();
        if state.abuse.len() > 100_000 {
            state
                .abuse
                .retain(|_, abuse| now.duration_since(abuse.since) < WINDOW);
        }
        let entry = state.abuse.entry(key).or_insert(Abuse {
            count: 0,
            since: now,
            banned_until: None,
        });
        if now.duration_since(entry.since) >= WINDOW {
            entry.count = 0;
            entry.since = now;
        }
        entry.count += 1;
        if entry.count >= limit {
            entry.banned_until = Some(now + ban);
            entry.count = 0;
        }
    }
}
