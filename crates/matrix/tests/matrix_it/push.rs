use axum::http::StatusCode;
use serde_json::{Value, json};
use sqlx::PgPool;

use crate::common::Harness;

const V3: &str = "/_matrix/client/v3";
const BOB: &str = "@bob:chat.example";

async fn trio(db: PgPool) -> (Harness, String, String, String) {
    let h = Harness::new(db).await;
    for name in ["alice", "bob", "carol"] {
        h.member(name).await;
    }
    let alice = h.login("alice").await;
    let bob = h.login("bob").await;
    let carol = h.login("carol").await;
    (h, alice, bob, carol)
}

async fn counts(h: &Harness, token: &str, room: &str) -> (i64, i64) {
    let sync = h.sync(token, None, 0).await;
    let room = &sync["rooms"]["join"][room]["unread_notifications"];
    (
        room["notification_count"].as_i64().unwrap_or(-1),
        room["highlight_count"].as_i64().unwrap_or(-1),
    )
}

async fn shared_room(h: &Harness, alice: &str, bob: &str, carol: &str) -> String {
    let room = h.group(alice, "team", &[BOB, "@carol:chat.example"]).await;
    h.join(bob, &room).await;
    h.join(carol, &room).await;
    room
}

#[sqlx::test(migrations = "../core/migrations")]
async fn the_server_default_rules_are_served_stored_and_synced(db: PgPool) {
    let (h, alice, ..) = trio(db).await;
    let rules = h
        .call("GET", &format!("{V3}/pushrules/"), Some(&alice), None)
        .await;
    let overrides = rules.body["global"]["override"].to_string();
    assert!(overrides.contains(".m.rule.master"));
    assert!(
        rules.body["global"]["underride"]
            .to_string()
            .contains(".m.rule.message")
    );
    let synced = h.sync(&alice, None, 0).await;
    assert!(
        synced["account_data"]["events"]
            .to_string()
            .contains("m.push_rules")
    );
    let one = h
        .call(
            "GET",
            &format!("{V3}/pushrules/global/underride/.m.rule.message"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(one.body["default"], true);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn mentions_highlight_only_the_mentioned_member(db: PgPool) {
    let (h, alice, bob, carol) = trio(db).await;
    let room = shared_room(&h, &alice, &bob, &carol).await;
    let path = format!("{V3}/rooms/{room}/send/m.room.message/m1");
    let body =
        json!({ "msgtype": "m.text", "body": "hi bob", "m.mentions": { "user_ids": [BOB] } });
    let sent = h.call("PUT", &path, Some(&alice), Some(body)).await;
    assert_eq!(sent.status, StatusCode::OK);
    assert_eq!(counts(&h, &bob, &room).await, (1, 1));
    assert_eq!(counts(&h, &carol, &room).await, (1, 0));
    assert_eq!(counts(&h, &alice, &room).await, (0, 0));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn custom_rules_mute_a_room_and_disabling_a_default_rule_stops_notifications(db: PgPool) {
    let (h, alice, bob, carol) = trio(db).await;
    let room = shared_room(&h, &alice, &bob, &carol).await;
    let mute = json!({
        "actions": [],
        "conditions": [{ "kind": "event_match", "key": "room_id", "pattern": room }],
    });
    let put = h
        .call(
            "PUT",
            &format!("{V3}/pushrules/global/override/mute-team"),
            Some(&bob),
            Some(mute),
        )
        .await;
    assert_eq!(put.status, StatusCode::OK, "{}", put.body);
    let off = h
        .call(
            "PUT",
            &format!("{V3}/pushrules/global/underride/.m.rule.message/enabled"),
            Some(&carol),
            Some(json!({ "enabled": false })),
        )
        .await;
    assert_eq!(off.status, StatusCode::OK);
    h.say(&alice, &room, "quiet please").await;
    assert_eq!(counts(&h, &bob, &room).await, (0, 0));
    assert_eq!(counts(&h, &carol, &room).await, (0, 0));
    let gone = h
        .call(
            "DELETE",
            &format!("{V3}/pushrules/global/override/mute-team"),
            Some(&bob),
            None,
        )
        .await;
    assert_eq!(gone.status, StatusCode::OK);
    h.say(&alice, &room, "loud again").await;
    assert_eq!(counts(&h, &bob, &room).await.0, 1);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn default_rules_cannot_be_replaced_or_deleted_and_placement_is_honoured(db: PgPool) {
    let (h, alice, ..) = trio(db).await;
    let base = format!("{V3}/pushrules/global/room");
    let first = h
        .call(
            "PUT",
            &format!("{base}/!a"),
            Some(&alice),
            Some(json!({ "actions": ["notify"] })),
        )
        .await;
    assert_eq!(first.status, StatusCode::OK);
    let second = h
        .call(
            "PUT",
            &format!("{base}/!b?before=!a"),
            Some(&alice),
            Some(json!({ "actions": [] })),
        )
        .await;
    assert_eq!(second.status, StatusCode::OK);
    let list = h
        .call(
            "GET",
            &format!("{V3}/pushrules/global/"),
            Some(&alice),
            None,
        )
        .await;
    let ids: Vec<&Value> = list.body["room"]
        .as_array()
        .unwrap()
        .iter()
        .map(|rule| &rule["rule_id"])
        .collect();
    assert_eq!(ids, vec!["!b", "!a"]);
    let redo = h
        .call(
            "PUT",
            &format!("{V3}/pushrules/global/override/.m.rule.master"),
            Some(&alice),
            Some(json!({ "actions": [] })),
        )
        .await;
    assert_eq!(redo.status, StatusCode::BAD_REQUEST);
    let delete = h
        .call(
            "DELETE",
            &format!("{V3}/pushrules/global/override/.m.rule.master"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(delete.status, StatusCode::BAD_REQUEST);
    let bad = h
        .call(
            "GET",
            &format!("{V3}/pushrules/global/nonsense/x"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(bad.status, StatusCode::BAD_REQUEST);
}
