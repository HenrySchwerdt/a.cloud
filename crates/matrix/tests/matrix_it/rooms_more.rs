use axum::http::StatusCode;
use serde_json::{Value, json};
use sqlx::PgPool;

use crate::common::Harness;

const V3: &str = "/_matrix/client/v3";
const BOB: &str = "@bob:chat.example";
const ALICE: &str = "@alice:chat.example";

async fn pair(db: PgPool) -> (Harness, String, String) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    h.member("bob").await;
    let alice = h.login("alice").await;
    let bob = h.login("bob").await;
    (h, alice, bob)
}

fn state_of<'a>(state: &'a Value, kind: &str, key: &str) -> Option<&'a Value> {
    state
        .as_array()?
        .iter()
        .find(|event| event["type"] == kind && event["state_key"] == key)
}

#[sqlx::test(migrations = "../core/migrations")]
async fn redactions_prune_content_and_need_power_for_other_peoples_events(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let mine = h.say(&bob, &room, "oops").await;
    let theirs = h.say(&alice, &room, "keep").await;
    let path = |event: &str, txn: &str| format!("{V3}/rooms/{room}/redact/{event}/{txn}");
    let denied = h
        .call("PUT", &path(&theirs, "r1"), Some(&bob), Some(json!({})))
        .await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);
    let own = h
        .call(
            "PUT",
            &path(&mine, "r2"),
            Some(&bob),
            Some(json!({ "reason": "typo" })),
        )
        .await;
    assert_eq!(own.status, StatusCode::OK, "{}", own.body);
    let shown = h
        .call(
            "GET",
            &format!("{V3}/rooms/{room}/event/{mine}"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(shown.body["content"], json!({}));
    assert!(shown.body["unsigned"]["redacted_because"].is_object());
    let moderated = h
        .call("PUT", &path(&mine, "r3"), Some(&alice), Some(json!({})))
        .await;
    assert_ne!(moderated.status, StatusCode::INTERNAL_SERVER_ERROR);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn edits_replies_and_reactions_are_plain_events_and_context_works(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let base = h.say(&alice, &room, "v1").await;
    let send = |kind: &str, txn: &str| format!("{V3}/rooms/{room}/send/{kind}/{txn}");
    let edit = h
        .call(
            "PUT",
            &send("m.room.message", "e"),
            Some(&alice),
            Some(json!({
                "msgtype": "m.text", "body": "* v2",
                "m.new_content": { "msgtype": "m.text", "body": "v2" },
                "m.relates_to": { "rel_type": "m.replace", "event_id": base },
            })),
        )
        .await;
    let react = h
        .call(
            "PUT",
            &send("m.reaction", "r"),
            Some(&bob),
            Some(json!({
                "m.relates_to": { "rel_type": "m.annotation", "event_id": base, "key": "👍" },
            })),
        )
        .await;
    let reply = h
        .call(
            "PUT",
            &send("m.room.message", "p"),
            Some(&bob),
            Some(json!({
                "msgtype": "m.text", "body": "re",
                "m.relates_to": { "m.in_reply_to": { "event_id": base } },
            })),
        )
        .await;
    for sent in [&edit, &react, &reply] {
        assert_eq!(sent.status, StatusCode::OK, "{}", sent.body);
    }
    let ctx = h
        .call(
            "GET",
            &format!("{V3}/rooms/{room}/context/{base}?limit=6"),
            Some(&bob),
            None,
        )
        .await;
    assert_eq!(ctx.body["event"]["content"]["body"], "v1");
    assert_eq!(ctx.body["events_after"].as_array().unwrap().len(), 3);
    assert!(
        ctx.body["state"]
            .as_array()
            .unwrap()
            .iter()
            .any(|event| event["type"] == "m.room.create")
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn encryption_policy_is_enforced_and_encryption_cannot_be_removed(db: PgPool) {
    let (h, alice, _bob) = pair(db).await;
    let room = h.group(&alice, "team", &[]).await;
    let path = format!("{V3}/rooms/{room}/state/m.room.encryption");
    let weak = h.call("PUT", &path, Some(&alice), Some(json!({}))).await;
    assert_eq!(weak.status, StatusCode::FORBIDDEN);
    let on = h
        .call(
            "PUT",
            &path,
            Some(&alice),
            Some(json!({ "algorithm": "m.megolm.v1.aes-sha2" })),
        )
        .await;
    assert_eq!(on.status, StatusCode::OK);
    let off = h
        .call(
            "PUT",
            &path,
            Some(&alice),
            Some(json!({ "algorithm": "none" })),
        )
        .await;
    assert_eq!(off.status, StatusCode::FORBIDDEN);
    let plain = h.group(&alice, "plain", &[]).await;
    h.cloud
        .chat
        .set_encryption_policy(&plain, acloud_core::chat::EncryptionPolicy::Forbidden)
        .await
        .unwrap();
    let denied = h
        .call(
            "PUT",
            &format!("{V3}/rooms/{plain}/state/m.room.encryption"),
            Some(&alice),
            Some(json!({ "algorithm": "m.megolm.v1.aes-sha2" })),
        )
        .await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn concurrent_senders_on_two_replicas_keep_the_room_linear(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let second = Harness::replica(&h);
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let mut jobs = Vec::new();
    for index in 0..12 {
        let (harness, token) = if index % 2 == 0 {
            (&h, &alice)
        } else {
            (&second, &bob)
        };
        let room = room.clone();
        jobs.push(async move {
            let path = format!("{V3}/rooms/{room}/send/m.room.message/c{index}");
            harness
                .call(
                    "PUT",
                    &path,
                    Some(token),
                    Some(json!({ "msgtype": "m.text", "body": index.to_string() })),
                )
                .await
        });
    }
    for reply in futures_util::future::join_all(jobs).await {
        assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    }
    let found = h.cloud.chat.room_positions(&room).await.unwrap();
    let depths: Vec<i64> = found.iter().map(|row| row.1).collect();
    assert!(
        depths.windows(2).all(|pair| pair[1] == pair[0] + 1),
        "{depths:?}"
    );
    let mut positions: Vec<i64> = found.iter().map(|row| row.0).collect();
    positions.dedup();
    assert_eq!(positions.len(), depths.len());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn ended_accounts_leave_their_rooms_and_lose_their_tokens(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let id = h.cloud.users.find_by_username("bob").await.unwrap().id;
    let user = h.cloud.users.find(id).await.unwrap();
    h.cloud
        .users
        .update(
            id,
            &acloud_core::users::UserUpdate {
                display_name: user.display_name,
                email: None,
                is_admin: false,
                is_disabled: true,
                quota_bytes: None,
            },
        )
        .await
        .unwrap();
    let dead = h
        .call("GET", &format!("{V3}/joined_rooms"), Some(&bob), None)
        .await;
    assert_eq!(dead.status, StatusCode::UNAUTHORIZED);
    let matrix = acloud_matrix::Matrix::new(h.cloud.clone(), crate::common::config(None));
    assert_eq!(matrix.leave_ended_accounts().await.unwrap(), 1);
    assert_eq!(matrix.leave_ended_accounts().await.unwrap(), 0);
    let members = h
        .call(
            "GET",
            &format!("{V3}/rooms/{room}/joined_members"),
            Some(&alice),
            None,
        )
        .await;
    assert!(members.body["joined"].get(BOB).is_none());
    let tags = h
        .call(
            "PUT",
            &format!("{V3}/user/{ALICE}/rooms/{room}/tags/m.favourite"),
            Some(&alice),
            Some(json!({ "order": 0.5 })),
        )
        .await;
    assert_eq!(tags.status, StatusCode::OK);
}
