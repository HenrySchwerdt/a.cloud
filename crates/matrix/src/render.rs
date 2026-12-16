use acloud_core::chat::StoredEvent;
use serde_json::{Map, Value, json};

pub fn client_event(event: &StoredEvent) -> Value {
    let mut object = Map::new();
    object.insert("type".to_owned(), json!(event.event_type));
    object.insert("sender".to_owned(), json!(event.sender));
    object.insert("content".to_owned(), event.content.clone());
    object.insert("origin_server_ts".to_owned(), json!(event.origin_server_ts));
    object.insert("event_id".to_owned(), json!(event.event_id));
    object.insert("room_id".to_owned(), json!(event.room_id));
    if let Some(key) = &event.state_key {
        object.insert("state_key".to_owned(), json!(key));
    }
    if let Some(target) = &event.redacts {
        object.insert("redacts".to_owned(), json!(target));
    }
    let mut unsigned = Map::new();
    if let Some(by) = &event.redacted_by {
        unsigned.insert(
            "redacted_because".to_owned(),
            json!({ "event_id": by, "type": "m.room.redaction", "content": {} }),
        );
    }
    object.insert("unsigned".to_owned(), Value::Object(unsigned));
    Value::Object(object)
}

pub fn stripped(event: &StoredEvent) -> Value {
    json!({
        "type": event.event_type,
        "state_key": event.state_key.clone().unwrap_or_default(),
        "sender": event.sender,
        "content": event.content,
    })
}

pub fn events(events: &[StoredEvent]) -> Vec<Value> {
    events.iter().map(client_event).collect()
}
