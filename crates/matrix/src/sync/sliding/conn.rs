use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, Instant};

use serde_json::{Map, Value};

use crate::error::{ApiError, ApiResult};
use crate::sync::positions::Positions;

const MAX_CONNECTIONS: usize = 20_000;
const IDLE: Duration = Duration::from_secs(30 * 60);

#[derive(Clone, Default)]
pub struct Conn {
    pub generation: String,
    pub lists: BTreeMap<String, Value>,
    pub subscriptions: BTreeMap<String, Value>,
    pub extensions: BTreeMap<String, Value>,
    pub sent: HashSet<String>,
    pub positions: Positions,
    pub replay: Option<(String, Value)>,
}

struct Entry {
    conn: Conn,
    used: Instant,
}

#[derive(Clone, Default)]
pub struct Conns {
    inner: Arc<Mutex<HashMap<String, Entry>>>,
}

fn merge(into: &mut BTreeMap<String, Value>, from: Option<&Value>) {
    let Some(Value::Object(incoming)) = from else {
        return;
    };
    for (name, value) in incoming {
        let slot = into
            .entry(name.clone())
            .or_insert_with(|| Value::Object(Map::new()));
        match (slot.as_object_mut(), value.as_object()) {
            (Some(existing), Some(update)) => existing.extend(update.clone()),
            _ => *slot = value.clone(),
        }
    }
}

impl Conn {
    pub fn apply(&mut self, body: &Value) {
        merge(&mut self.lists, body.get("lists"));
        merge(&mut self.subscriptions, body.get("room_subscriptions"));
        merge(&mut self.extensions, body.get("extensions"));
        if let Some(removed) = body.get("unsubscribe_rooms").and_then(Value::as_array) {
            for room in removed.iter().filter_map(Value::as_str) {
                self.subscriptions.remove(room);
            }
        }
    }
}

impl Conns {
    pub fn begin(&self, key: &str) -> Conn {
        let conn = Conn {
            generation: acloud_core::secret::random_token(8),
            ..Conn::default()
        };
        self.store(key, conn.clone());
        conn
    }

    pub fn resume(&self, key: &str, generation: &str) -> ApiResult<Conn> {
        let mut map = self.inner.lock().unwrap_or_else(PoisonError::into_inner);
        let found = map
            .get_mut(key)
            .filter(|entry| entry.conn.generation == generation)
            .ok_or_else(|| {
                ApiError::new(
                    axum::http::StatusCode::BAD_REQUEST,
                    "M_UNKNOWN_POS",
                    "The sync connection is unknown, start a new one",
                )
            })?;
        found.used = Instant::now();
        Ok(found.conn.clone())
    }

    pub fn store(&self, key: &str, conn: Conn) {
        let mut map = self.inner.lock().unwrap_or_else(PoisonError::into_inner);
        if map.len() >= MAX_CONNECTIONS {
            map.retain(|_, entry| entry.used.elapsed() < IDLE);
        }
        map.insert(
            key.to_owned(),
            Entry {
                conn,
                used: Instant::now(),
            },
        );
    }
}
