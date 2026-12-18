use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use acloud_core::secret::random_token;
use serde_json::Value;

const TTL: Duration = Duration::from_secs(600);
const MAX_ENTRIES: usize = 512;

#[derive(Clone, Debug)]
pub struct PendingCall {
    pub user_id: i64,
    pub tool: String,
    pub app: String,
    pub arguments: Value,
    created: Instant,
}

static STORE: LazyLock<Mutex<HashMap<String, PendingCall>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

pub fn insert(user_id: i64, tool: String, app: String, arguments: Value) -> String {
    let token = random_token(24);
    let now = Instant::now();
    let mut guard = STORE.lock().unwrap_or_else(|e| e.into_inner());
    guard.retain(|_, item| now.duration_since(item.created) < TTL);
    if guard.len() >= MAX_ENTRIES
        && let Some(oldest) = guard
            .iter()
            .min_by_key(|(_, item)| item.created)
            .map(|(k, _)| k.clone())
    {
        guard.remove(&oldest);
    }
    guard.insert(
        token.clone(),
        PendingCall {
            user_id,
            tool,
            app,
            arguments,
            created: now,
        },
    );
    token
}

pub fn take(user_id: i64, token: &str) -> Option<PendingCall> {
    let now = Instant::now();
    let mut guard = STORE.lock().unwrap_or_else(|e| e.into_inner());
    guard.retain(|_, item| now.duration_since(item.created) < TTL);
    let matches_user = guard.get(token).is_some_and(|item| item.user_id == user_id);
    if !matches_user {
        return None;
    }
    guard.remove(token)
}
