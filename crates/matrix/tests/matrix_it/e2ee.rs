use std::collections::BTreeSet;

use axum::http::StatusCode;
use serde_json::{Value, json};
use sqlx::PgPool;

use crate::common::{Harness, PASSWORD};

const V3: &str = "/_matrix/client/v3";
const ALICE: &str = "@alice:chat.example";
const BOB: &str = "@bob:chat.example";

async fn pair(db: PgPool) -> (Harness, String, String) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    h.member("bob").await;
    let alice = h.login("alice").await;
    let bob = h.login("bob").await;
    (h, alice, bob)
}

async fn device_of(h: &Harness, token: &str) -> String {
    let who = h
        .call("GET", &format!("{V3}/account/whoami"), Some(token), None)
        .await;
    who.body["device_id"].as_str().unwrap().to_owned()
}

fn otks(count: usize) -> Value {
    let mut keys = serde_json::Map::new();
    for index in 0..count {
        keys.insert(
            format!("signed_curve25519:K{index}"),
            json!({ "key": format!("otk{index}"), "signatures": {} }),
        );
    }
    Value::Object(keys)
}

async fn publish(h: &Harness, token: &str, mxid: &str, count: usize) -> String {
    let device = device_of(h, token).await;
    let body = json!({
        "device_keys": { "user_id": mxid, "device_id": device, "algorithms": ["m.olm.v1.curve25519-aes-sha2"],
            "keys": { format!("curve25519:{device}"): "curve", format!("ed25519:{device}"): "ed" }, "signatures": {} },
        "one_time_keys": otks(count),
        "fallback_keys": { "signed_curve25519:FB": { "key": "fallback", "fallback": true, "signatures": {} } },
    });
    let reply = h
        .call(
            "POST",
            &format!("{V3}/keys/upload"),
            Some(token),
            Some(body),
        )
        .await;
    assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    assert_eq!(
        reply.body["one_time_key_counts"]["signed_curve25519"],
        count
    );
    device
}

#[sqlx::test(migrations = "../core/migrations")]
async fn device_keys_upload_query_and_ownership(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let device = publish(&h, &alice, ALICE, 5).await;
    let found = h
        .call(
            "POST",
            &format!("{V3}/keys/query"),
            Some(&bob),
            Some(json!({ "device_keys": { ALICE: [] } })),
        )
        .await;
    assert_eq!(
        found.body["device_keys"][ALICE][&device]["keys"][format!("ed25519:{device}")],
        "ed"
    );
    let forged = json!({ "device_keys": { "user_id": BOB, "device_id": device, "keys": {} } });
    let refused = h
        .call(
            "POST",
            &format!("{V3}/keys/upload"),
            Some(&alice),
            Some(forged),
        )
        .await;
    assert_eq!(refused.status, StatusCode::BAD_REQUEST);
    let elsewhere =
        json!({ "device_keys": { "user_id": ALICE, "device_id": "OTHER", "keys": {} } });
    let refused = h
        .call(
            "POST",
            &format!("{V3}/keys/upload"),
            Some(&alice),
            Some(elsewhere),
        )
        .await;
    assert_eq!(refused.status, StatusCode::BAD_REQUEST);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn claiming_falls_back_and_never_hands_a_one_time_key_out_twice(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let device = publish(&h, &alice, ALICE, 8).await;
    let claim = || json!({ "one_time_keys": { ALICE: { device.clone(): "signed_curve25519" } } });
    let path = format!("{V3}/keys/claim");
    let mut jobs = Vec::new();
    for _ in 0..12 {
        jobs.push(h.call("POST", &path, Some(&bob), Some(claim())));
    }
    let replies = futures_util::future::join_all(jobs).await;
    let mut ids = Vec::new();
    for reply in &replies {
        assert_eq!(reply.status, StatusCode::OK);
        let entry = &reply.body["one_time_keys"][ALICE][&device];
        ids.push(entry.as_object().unwrap().keys().next().unwrap().clone());
    }
    let unique: BTreeSet<&String> = ids.iter().filter(|id| !id.ends_with(":FB")).collect();
    assert_eq!(unique.len(), 8, "{ids:?}");
    assert_eq!(ids.iter().filter(|id| id.ends_with(":FB")).count(), 4);
    let counts = h.sync(&alice, None, 0).await;
    assert_eq!(
        counts["device_one_time_keys_count"]
            .get("signed_curve25519")
            .and_then(Value::as_i64)
            .unwrap_or(0),
        0
    );
    assert_eq!(counts["device_unused_fallback_key_types"], json!([]));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn key_claims_are_rate_limited(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let device = publish(&h, &alice, ALICE, 1).await;
    let body = json!({ "one_time_keys": { ALICE: { device: "signed_curve25519" } } });
    let mut limited = false;
    for _ in 0..130 {
        let reply = h
            .call(
                "POST",
                &format!("{V3}/keys/claim"),
                Some(&bob),
                Some(body.clone()),
            )
            .await;
        limited |= reply.status == StatusCode::TOO_MANY_REQUESTS;
    }
    assert!(limited);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn to_device_messages_arrive_once_and_device_changes_show_in_sync(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.dm(&alice, BOB).await;
    h.join(&bob, &room).await;
    let bob_device = device_of(&h, &bob).await;
    let start = h.sync(&bob, None, 0).await["next_batch"]
        .as_str()
        .unwrap()
        .to_owned();
    let send = h
        .call(
            "PUT",
            &format!("{V3}/sendToDevice/m.room_key_request/t1"),
            Some(&alice),
            Some(json!({ "messages": { BOB: { bob_device.clone(): { "action": "request" } } } })),
        )
        .await;
    assert_eq!(send.status, StatusCode::OK);
    let first = h.sync(&bob, Some(&start), 0).await;
    assert_eq!(first["to_device"]["events"][0]["sender"], ALICE);
    assert_eq!(
        first["to_device"]["events"][0]["type"],
        "m.room_key_request"
    );
    let second = h
        .sync(&bob, Some(first["next_batch"].as_str().unwrap()), 0)
        .await;
    assert_eq!(second["to_device"]["events"], json!([]));
    publish(&h, &alice, ALICE, 1).await;
    let changed = h
        .sync(&bob, Some(second["next_batch"].as_str().unwrap()), 0)
        .await;
    assert!(
        changed["device_lists"]["changed"]
            .to_string()
            .contains(ALICE)
    );
    let range = format!(
        "{V3}/keys/changes?from={start}&to={}",
        changed["next_batch"].as_str().unwrap()
    );
    let listed = h.call("GET", &range, Some(&bob), None).await;
    assert!(listed.body["changed"].to_string().contains(ALICE));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn cross_signing_needs_the_password_to_be_replaced_and_signatures_show_up(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let key = |usage: &str, id: &str| json!({ "user_id": ALICE, "usage": [usage], "keys": { format!("ed25519:{id}"): id } });
    let upload = |auth: Option<Value>| {
        let mut body = json!({ "master_key": key("master", "MASTER"), "self_signing_key": key("self_signing", "SELF"), "user_signing_key": key("user_signing", "USER") });
        if let Some(auth) = auth {
            body["auth"] = auth;
        }
        body
    };
    let first = h
        .call(
            "POST",
            &format!("{V3}/keys/device_signing/upload"),
            Some(&alice),
            Some(upload(None)),
        )
        .await;
    assert_eq!(first.status, StatusCode::OK, "{}", first.body);
    let replace = h
        .call(
            "POST",
            &format!("{V3}/keys/device_signing/upload"),
            Some(&alice),
            Some(upload(None)),
        )
        .await;
    assert_eq!(replace.status, StatusCode::UNAUTHORIZED);
    let auth = json!({ "type": "m.login.password", "password": PASSWORD });
    let again = h
        .call(
            "POST",
            &format!("{V3}/keys/device_signing/upload"),
            Some(&alice),
            Some(upload(Some(auth))),
        )
        .await;
    assert_eq!(again.status, StatusCode::OK);
    let foreign = json!({ "master_key": { "user_id": BOB, "usage": ["master"], "keys": {} } });
    let stolen = h
        .call(
            "POST",
            &format!("{V3}/keys/device_signing/upload"),
            Some(&alice),
            Some(foreign),
        )
        .await;
    assert_eq!(stolen.status, StatusCode::BAD_REQUEST);
    let signed =
        json!({ ALICE: { "MASTER": { "signatures": { ALICE: { "ed25519:SELF": "sig" } } } } });
    let stored = h
        .call(
            "POST",
            &format!("{V3}/keys/signatures/upload"),
            Some(&alice),
            Some(signed.clone()),
        )
        .await;
    assert_eq!(stored.status, StatusCode::OK);
    let impostor = h
        .call(
            "POST",
            &format!("{V3}/keys/signatures/upload"),
            Some(&bob),
            Some(signed),
        )
        .await;
    assert_eq!(impostor.status, StatusCode::FORBIDDEN);
    let seen = h
        .call(
            "POST",
            &format!("{V3}/keys/query"),
            Some(&bob),
            Some(json!({ "device_keys": { ALICE: [] } })),
        )
        .await;
    assert_eq!(
        seen.body["master_keys"][ALICE]["signatures"][ALICE]["ed25519:SELF"],
        "sig"
    );
    assert!(seen.body["user_signing_keys"].get(ALICE).is_none());
    let own = h
        .call(
            "POST",
            &format!("{V3}/keys/query"),
            Some(&alice),
            Some(json!({ "device_keys": { ALICE: [] } })),
        )
        .await;
    assert!(own.body["user_signing_keys"].get(ALICE).is_some());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn key_backup_versions_store_and_return_sessions(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let none = h
        .call(
            "GET",
            &format!("{V3}/room_keys/version"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(none.status, StatusCode::NOT_FOUND);
    let made = h.call("POST", &format!("{V3}/room_keys/version"), Some(&alice), Some(json!({ "algorithm": "m.megolm_backup.v1.curve25519-aes-sha2", "auth_data": { "public_key": "pk" } }))).await;
    let version = made.body["version"].as_str().unwrap().to_owned();
    let put = json!({ "rooms": { "!r": { "sessions": { "s1": { "first_message_index": 0, "forwarded_count": 0, "is_verified": true, "session_data": { "ciphertext": "x" } } } } } });
    let stored = h
        .call(
            "PUT",
            &format!("{V3}/room_keys/keys?version={version}"),
            Some(&alice),
            Some(put.clone()),
        )
        .await;
    assert_eq!(stored.body["count"], 1);
    let wrong = h
        .call(
            "PUT",
            &format!("{V3}/room_keys/keys?version=999"),
            Some(&alice),
            Some(put),
        )
        .await;
    assert_eq!(wrong.body["errcode"], "M_WRONG_ROOM_KEYS_VERSION");
    let fetched = h
        .call(
            "GET",
            &format!("{V3}/room_keys/keys?version={version}"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(
        fetched.body["rooms"]["!r"]["sessions"]["s1"]["session_data"]["ciphertext"],
        "x"
    );
    let hidden = h
        .call(
            "GET",
            &format!("{V3}/room_keys/keys?version={version}"),
            Some(&bob),
            None,
        )
        .await;
    assert_eq!(hidden.status, StatusCode::NOT_FOUND);
    let info = h
        .call(
            "GET",
            &format!("{V3}/room_keys/version"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(info.body["count"], 1);
    let removed = h
        .call(
            "DELETE",
            &format!("{V3}/room_keys/keys/!r/s1?version={version}"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(removed.body["count"], 0);
    let gone = h
        .call(
            "DELETE",
            &format!("{V3}/room_keys/version/{version}"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(gone.status, StatusCode::OK);
}
