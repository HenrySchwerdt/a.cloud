use std::time::{Duration, Instant};

use axum::http::StatusCode;
use serde_json::{Value, json};
use sqlx::PgPool;

use crate::common::{Harness, Reply};

const PATH: &str = "/_matrix/client/unstable/org.matrix.simplified_msc3575/sync";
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

fn request() -> Value {
    json!({
        "conn_id": "main",
        "lists": { "all": {
            "ranges": [[0, 9]],
            "required_state": [["m.room.name", ""], ["m.room.encryption", ""], ["m.room.member", "$ME"]],
            "timeline_limit": 5,
        } },
        "extensions": {
            "to_device": { "enabled": true },
            "e2ee": { "enabled": true },
            "account_data": { "enabled": true },
            "receipts": { "enabled": true },
            "typing": { "enabled": true },
        },
    })
}

async fn ask(h: &Harness, token: &str, pos: Option<&str>, timeout: u64, body: Value) -> Reply {
    let mut path = format!("{PATH}?timeout={timeout}");
    if let Some(pos) = pos {
        path.push_str(&format!("&pos={pos}"));
    }
    h.call("POST", &path, Some(token), Some(body)).await
}

#[sqlx::test(migrations = "../core/migrations")]
async fn the_first_request_lists_rooms_and_later_ones_only_changes(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let dm = h.dm(&alice, BOB).await;
    let group = h.group(&bob, "bobs", &[]).await;
    h.join(&bob, &dm).await;
    h.say(&alice, &dm, "hello").await;
    let first = ask(&h, &bob, None, 0, request()).await;
    assert_eq!(first.status, StatusCode::OK, "{}", first.body);
    assert_eq!(first.body["lists"]["all"]["count"], 2);
    let rooms = &first.body["rooms"];
    assert_eq!(rooms[&dm]["initial"], true);
    assert_eq!(rooms[&dm]["is_dm"], true);
    assert_eq!(
        rooms[&dm]["timeline"].as_array().unwrap().last().unwrap()["content"]["body"],
        "hello"
    );
    assert!(
        rooms[&dm]["required_state"]
            .to_string()
            .contains("m.room.encryption")
    );
    assert_eq!(rooms[&dm]["notification_count"], 1);
    assert_eq!(rooms[&group]["initial"], true);
    assert!(first.body["extensions"]["e2ee"]["device_one_time_keys_count"].is_object());
    let pos = first.body["pos"].as_str().unwrap().to_owned();
    let quiet = ask(&h, &bob, Some(&pos), 0, json!({ "conn_id": "main" })).await;
    assert!(quiet.body["rooms"].as_object().unwrap().is_empty());
    h.say(&alice, &dm, "again").await;
    let pos = quiet.body["pos"].as_str().unwrap().to_owned();
    let delta = ask(&h, &bob, Some(&pos), 0, json!({ "conn_id": "main" })).await;
    let rooms = delta.body["rooms"].as_object().unwrap();
    assert_eq!(rooms.len(), 1);
    assert_eq!(rooms[&dm]["initial"], false);
    assert_eq!(rooms[&dm]["num_live"], 1);
    assert_eq!(rooms[&dm]["timeline"][0]["content"]["body"], "again");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn invites_come_as_stripped_state_and_joining_turns_them_into_rooms(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let dm = h.dm(&alice, BOB).await;
    let first = ask(&h, &bob, None, 0, request()).await;
    let invite = &first.body["rooms"][&dm];
    assert!(invite["invite_state"].to_string().contains("m.room.member"));
    assert!(
        !invite["invite_state"]
            .to_string()
            .contains("m.room.message")
    );
    h.join(&bob, &dm).await;
    let pos = first.body["pos"].as_str().unwrap().to_owned();
    let after = ask(&h, &bob, Some(&pos), 0, json!({ "conn_id": "main" })).await;
    assert!(after.body["rooms"][&dm]["invite_state"].is_null());
    assert!(after.body["rooms"][&dm]["timeline"].is_array());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn unknown_positions_and_foreign_connections_are_refused(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    h.dm(&alice, BOB).await;
    let first = ask(&h, &bob, None, 0, request()).await;
    let pos = first.body["pos"].as_str().unwrap().to_owned();
    let stolen = ask(&h, &alice, Some(&pos), 0, json!({ "conn_id": "main" })).await;
    assert_eq!(stolen.status, StatusCode::BAD_REQUEST);
    assert_eq!(stolen.body["errcode"], "M_UNKNOWN_POS");
    let bogus = ask(&h, &bob, Some("nonsense"), 0, json!({ "conn_id": "main" })).await;
    assert_eq!(bogus.body["errcode"], "M_UNKNOWN_POS");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn a_parked_sliding_sync_wakes_for_a_message(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let other = h.replica();
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let first = ask(&h, &bob, None, 0, request()).await;
    let pos = first.body["pos"].as_str().unwrap().to_owned();
    let started = Instant::now();
    let (woken, ()) = tokio::join!(
        ask(&h, &bob, Some(&pos), 20_000, json!({ "conn_id": "main" })),
        async {
            tokio::time::sleep(Duration::from_millis(400)).await;
            other.say(&alice, &room, "ping").await;
        }
    );
    assert!(started.elapsed() < Duration::from_secs(8));
    assert_eq!(
        woken.body["rooms"][&room]["timeline"][0]["content"]["body"],
        "ping"
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn room_subscriptions_and_left_rooms_are_reported(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    h.say(&alice, &room, "one").await;
    let body = json!({
        "conn_id": "s",
        "room_subscriptions": { room.clone(): { "required_state": [["*", "*"]], "timeline_limit": 10 } },
    });
    let first = ask(&h, &bob, None, 0, body).await;
    assert!(
        first.body["rooms"][&room]["required_state"]
            .as_array()
            .unwrap()
            .len()
            > 3
    );
    let pos = first.body["pos"].as_str().unwrap().to_owned();
    h.call(
        "POST",
        &format!("/_matrix/client/v3/rooms/{room}/kick"),
        Some(&alice),
        Some(json!({ "user_id": BOB })),
    )
    .await;
    let gone = ask(&h, &bob, Some(&pos), 0, json!({ "conn_id": "s" })).await;
    assert!(
        gone.body["rooms"][&room]["timeline"]
            .to_string()
            .contains("leave")
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn a_retried_request_gets_the_same_answer_and_loses_no_room(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let first = ask(&h, &bob, None, 0, request()).await;
    let pos = first.body["pos"].as_str().unwrap().to_owned();
    let other = h.group(&alice, "second", &[BOB]).await;
    h.join(&bob, &other).await;
    let body = json!({ "conn_id": "main" });
    let once = ask(&h, &bob, Some(&pos), 0, body.clone()).await;
    assert_eq!(once.body["rooms"][&other]["initial"], true);
    let twice = ask(&h, &bob, Some(&pos), 0, body).await;
    assert_eq!(once.body, twice.body);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn rooms_in_the_direct_account_data_count_as_direct_messages(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "pair", &[BOB]).await;
    h.join(&bob, &room).await;
    let direct = format!("/_matrix/client/v3/user/{BOB}/account_data/m.direct");
    h.call(
        "PUT",
        &direct,
        Some(&bob),
        Some(json!({ ALICE: [room.clone()] })),
    )
    .await;
    let mut body = request();
    body["lists"]["dms"] =
        json!({ "ranges": [[0, 9]], "timeline_limit": 1, "filters": { "is_dm": true } });
    let reply = ask(&h, &bob, None, 0, body).await;
    assert_eq!(reply.body["lists"]["dms"]["count"], 1);
    assert_eq!(reply.body["rooms"][&room]["is_dm"], true);
}
