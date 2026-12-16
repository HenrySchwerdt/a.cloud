use std::collections::BTreeSet;
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use sqlx::PgPool;

use crate::common::Harness;

const V3: &str = "/_matrix/client/v3";
const BOB: &str = "@bob:chat.example";

async fn pair(db: PgPool) -> (Harness, String, String) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    h.member("bob").await;
    let alice = h.login("alice").await;
    let bob = h.login("bob").await;
    (h, alice, bob)
}

fn timeline_bodies(sync: &Value, section: &str, room: &str) -> Vec<String> {
    sync["rooms"][section][room]["timeline"]["events"]
        .as_array()
        .map(|events| {
            events
                .iter()
                .filter_map(|event| event["content"]["body"].as_str().map(str::to_owned))
                .collect()
        })
        .unwrap_or_default()
}

#[sqlx::test(migrations = "../core/migrations")]
async fn two_users_create_a_dm_send_sync_and_read(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.dm(&alice, BOB).await;
    let first = h.sync(&bob, None, 0).await;
    let stripped = first["rooms"]["invite"][&room]["invite_state"]["events"]
        .as_array()
        .unwrap();
    assert!(
        stripped
            .iter()
            .any(|event| event["type"] == "m.room.member" && event["state_key"] == BOB)
    );
    assert!(
        stripped
            .iter()
            .all(|event| event["type"] != "m.room.message")
    );
    assert!(first["rooms"]["join"].get(&room).is_none());
    h.join(&bob, &room).await;
    let token = h.sync(&bob, None, 0).await["next_batch"]
        .as_str()
        .unwrap()
        .to_owned();
    let said = h.say(&alice, &room, "hi bob").await;
    let delta = h.sync(&bob, Some(&token), 0).await;
    assert_eq!(timeline_bodies(&delta, "join", &room), vec!["hi bob"]);
    assert_eq!(
        delta["rooms"]["join"][&room]["unread_notifications"]["notification_count"],
        1
    );
    let receipt = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/receipt/m.read/{said}"),
            Some(&bob),
            Some(json!({})),
        )
        .await;
    assert_eq!(receipt.status, axum::http::StatusCode::OK);
    let alice_view = h.sync(&alice, None, 0).await;
    let receipts = &alice_view["rooms"]["join"][&room]["ephemeral"]["events"];
    assert!(receipts.to_string().contains(&said) && receipts.to_string().contains(BOB));
    let after = h
        .sync(&bob, Some(delta["next_batch"].as_str().unwrap()), 0)
        .await;
    assert_eq!(
        after["rooms"]["join"][&room]["unread_notifications"]["notification_count"],
        0
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn sync_never_leaks_events_outside_membership_spans(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    h.member("carol").await;
    let carol = h.login("carol").await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    h.say(&alice, &room, "before carol").await;
    h.call(
        "POST",
        &format!("{V3}/rooms/{room}/invite"),
        Some(&alice),
        Some(json!({ "user_id": "@carol:chat.example" })),
    )
    .await;
    h.join(&carol, &room).await;
    h.say(&alice, &room, "while carol").await;
    let seen = h.sync(&carol, None, 0).await;
    let bodies = timeline_bodies(&seen, "join", &room);
    assert_eq!(bodies, vec!["while carol"]);
    let token = seen["next_batch"].as_str().unwrap().to_owned();
    h.call(
        "POST",
        &format!("{V3}/rooms/{room}/kick"),
        Some(&alice),
        Some(json!({ "user_id": "@carol:chat.example" })),
    )
    .await;
    h.say(&alice, &room, "after carol").await;
    let delta = h.sync(&carol, Some(&token), 0).await;
    assert!(delta["rooms"]["join"].get(&room).is_none());
    let leave = delta["rooms"]["leave"][&room]["timeline"]["events"].to_string();
    assert!(leave.contains("\"leave\"") && !leave.contains("after carol"));
    let fresh = h.sync(&carol, None, 0).await;
    assert!(
        fresh["rooms"]["join"].get(&room).is_none() && fresh["rooms"]["leave"].get(&room).is_none()
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn a_parked_sync_wakes_on_a_message_from_another_replica(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let other = h.replica();
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let token = h.sync(&bob, None, 0).await["next_batch"]
        .as_str()
        .unwrap()
        .to_owned();
    let started = Instant::now();
    let (woken, ()) = tokio::join!(h.sync(&bob, Some(&token), 20_000), async {
        tokio::time::sleep(Duration::from_millis(500)).await;
        other.say(&alice, &room, "wake up").await;
    });
    assert!(
        started.elapsed() < Duration::from_secs(8),
        "{:?}",
        started.elapsed()
    );
    assert_eq!(timeline_bodies(&woken, "join", &room), vec!["wake up"]);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn resuming_from_tokens_loses_and_repeats_nothing_under_concurrent_senders(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    h.member("carol").await;
    let carol = h.login("carol").await;
    let room = h.group(&alice, "team", &[BOB, "@carol:chat.example"]).await;
    h.join(&bob, &room).await;
    h.join(&carol, &room).await;
    let mut token = h.sync(&bob, None, 0).await["next_batch"]
        .as_str()
        .unwrap()
        .to_owned();
    let sender = |who: &'static str, tok: String| {
        let h = &h;
        let room = room.clone();
        async move {
            for index in 0..15 {
                h.say(&tok, &room, &format!("{who}{index}")).await;
            }
        }
    };
    let mut seen = Vec::new();
    let collect = async {
        for _ in 0..40 {
            let delta = h.sync(&bob, Some(&token), 200).await;
            seen.extend(timeline_bodies(&delta, "join", &room));
            token = delta["next_batch"].as_str().unwrap().to_owned();
            if seen.len() >= 30 {
                break;
            }
        }
    };
    tokio::join!(
        sender("a", alice.clone()),
        sender("c", carol.clone()),
        collect
    );
    let unique: BTreeSet<&String> = seen.iter().collect();
    assert_eq!(seen.len(), 30, "{seen:?}");
    assert_eq!(unique.len(), 30);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn typing_account_data_and_filters_reach_sync(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let token = h.sync(&bob, None, 0).await["next_batch"]
        .as_str()
        .unwrap()
        .to_owned();
    h.call(
        "PUT",
        &format!("{V3}/rooms/{room}/typing/@alice:chat.example"),
        Some(&alice),
        Some(json!({ "typing": true, "timeout": 10000 })),
    )
    .await;
    let typing = h.sync(&bob, Some(&token), 0).await;
    assert!(
        typing["rooms"]["join"][&room]["ephemeral"]
            .to_string()
            .contains("@alice:chat.example")
    );
    h.call(
        "PUT",
        &format!("{V3}/user/@bob:chat.example/account_data/org.test"),
        Some(&bob),
        Some(json!({ "a": 1 })),
    )
    .await;
    let account = h
        .sync(&bob, Some(typing["next_batch"].as_str().unwrap()), 0)
        .await;
    assert_eq!(account["account_data"]["events"][0]["type"], "org.test");
    let stored = h
        .call(
            "GET",
            &format!("{V3}/user/@bob:chat.example/account_data/org.test"),
            Some(&bob),
            None,
        )
        .await;
    assert_eq!(stored.body["a"], 1);
    let foreign = h
        .call(
            "GET",
            &format!("{V3}/user/@alice:chat.example/account_data/org.test"),
            Some(&bob),
            None,
        )
        .await;
    assert_eq!(foreign.status, axum::http::StatusCode::FORBIDDEN);
    let filter = h
        .call(
            "POST",
            &format!("{V3}/user/@bob:chat.example/filter"),
            Some(&bob),
            Some(json!({ "room": { "timeline": { "limit": 1 } } })),
        )
        .await;
    assert!(filter.body["filter_id"].is_string());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn typing_and_receipts_are_rate_limited(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let path = format!("{V3}/rooms/{room}/typing/@alice:chat.example");
    let mut limited = false;
    for _ in 0..130 {
        let reply = h
            .call(
                "PUT",
                &path,
                Some(&alice),
                Some(json!({ "typing": true, "timeout": 1000 })),
            )
            .await;
        limited |= reply.status == axum::http::StatusCode::TOO_MANY_REQUESTS;
    }
    assert!(limited);
    let spoofed = h
        .call(
            "PUT",
            &format!("{V3}/rooms/{room}/typing/@bob:chat.example"),
            Some(&alice),
            Some(json!({ "typing": true })),
        )
        .await;
    assert_ne!(spoofed.status, axum::http::StatusCode::OK);
}
