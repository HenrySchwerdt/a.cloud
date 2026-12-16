use axum::Json;
use axum::extract::State;
use serde_json::{Value, json};

use crate::error::ApiResult;
use crate::state::Matrix;

pub const ROOM_VERSION: &str = "12";

const VERSIONS: [&str; 14] = [
    "r0.0.1", "r0.1.0", "r0.2.0", "r0.3.0", "r0.4.0", "r0.5.0", "r0.6.0", "r0.6.1", "v1.1", "v1.2",
    "v1.3", "v1.4", "v1.5", "v1.6",
];

pub async fn versions() -> Json<Value> {
    Json(json!({
        "versions": VERSIONS,
        "unstable_features": {
            "org.matrix.simplified_msc3575": true,
            "org.matrix.msc4143": true,
        },
    }))
}

pub async fn well_known(State(matrix): State<Matrix>) -> Json<Value> {
    let mut document = json!({ "m.homeserver": { "base_url": matrix.config.base_url() } });
    if let (Some(url), Some(object)) = (&matrix.config.rtc_focus_url, document.as_object_mut()) {
        object.insert(
            "org.matrix.msc4143.rtc_foci".to_owned(),
            json!([{ "type": "livekit", "livekit_service_url": url }]),
        );
    }
    Json(document)
}

pub async fn capabilities() -> ApiResult {
    Ok(Json(json!({
        "capabilities": {
            "m.change_password": { "enabled": false },
            "m.room_versions": {
                "default": ROOM_VERSION,
                "available": { "11": "stable", "12": "stable" },
            },
            "m.set_displayname": { "enabled": true },
            "m.set_avatar_url": { "enabled": false },
            "m.3pid_changes": { "enabled": false },
            "m.get_login_token": { "enabled": false },
        },
    })))
}
