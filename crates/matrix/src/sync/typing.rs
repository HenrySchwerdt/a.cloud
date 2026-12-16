use std::collections::HashMap;
use std::sync::{Arc, Mutex, PoisonError};

use crate::engine::now_ms;

#[derive(Clone, Default)]
pub struct Typing {
    rooms: Arc<Mutex<HashMap<String, Room>>>,
}

#[derive(Default)]
struct Room {
    users: HashMap<String, i64>,
    changed_at: i64,
}

impl Typing {
    pub fn set(&self, room_id: &str, user: &str, typing: bool, timeout_ms: i64) {
        let now = now_ms();
        let mut rooms = self.rooms.lock().unwrap_or_else(PoisonError::into_inner);
        let room = rooms.entry(room_id.to_owned()).or_default();
        room.users.retain(|_, until| *until > now);
        let was = room.users.contains_key(user);
        if typing {
            room.users
                .insert(user.to_owned(), now + timeout_ms.clamp(1000, 120_000));
        } else {
            room.users.remove(user);
        }
        if was != typing {
            room.changed_at = now;
        }
    }

    pub fn users(&self, room_id: &str) -> Vec<String> {
        let now = now_ms();
        let rooms = self.rooms.lock().unwrap_or_else(PoisonError::into_inner);
        let mut users: Vec<String> = rooms
            .get(room_id)
            .map(|room| {
                room.users
                    .iter()
                    .filter(|(_, until)| **until > now)
                    .map(|(user, _)| user.clone())
                    .collect()
            })
            .unwrap_or_default();
        users.sort();
        users
    }

    pub fn changed_since(&self, since: i64) -> Vec<String> {
        self.rooms
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .iter()
            .filter(|(_, room)| room.changed_at > since)
            .map(|(id, _)| id.clone())
            .collect()
    }
}
