use crate::common::Harness;
use axum::http::StatusCode;
use serde_json::{Value, json};
use sqlx::PgPool;

pub(crate) const V3: &str = "/_matrix/client/v3";
pub(crate) const BOB: &str = "@bob:chat.example";
pub(crate) const ALICE: &str = "@alice:chat.example";

pub(crate) async fn pair(db: PgPool) -> (Harness, String, String) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    h.member("bob").await;
    let alice = h.login("alice").await;
    let bob = h.login("bob").await;
    (h, alice, bob)
}

pub(crate) fn state_of<'a>(state: &'a Value, kind: &str, key: &str) -> Option<&'a Value> {
    state
        .as_array()?
        .iter()
        .find(|event| event["type"] == kind && event["state_key"] == key)
}

#[sqlx::test(migrations = "../core/migrations")]
async fn a_direct_message_room_is_version_12_encrypted_and_hash_addressed(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.dm(&alice, BOB).await;
    assert!(room.starts_with('!') && !room.contains(':'));
    let state = h
        .call(
            "GET",
            &format!("{V3}/rooms/{room}/state"),
            Some(&alice),
            None,
        )
        .await;
    let create = state_of(&state.body, "m.room.create", "").unwrap();
    assert_eq!(create["content"]["room_version"], "12");
    assert!(create["content"].get("creator").is_none());
    assert_eq!(
        format!("!{}", &create["event_id"].as_str().unwrap()[1..]),
        room
    );
    assert!(state_of(&state.body, "m.room.encryption", "").is_some());
    assert_eq!(
        state_of(&state.body, "m.room.member", BOB).unwrap()["content"]["membership"],
        "invite"
    );
    let invited = h
        .call("GET", &format!("{V3}/joined_rooms"), Some(&bob), None)
        .await;
    assert_eq!(invited.body["joined_rooms"], json!([]));
    h.join(&bob, &room).await;
    let joined = h
        .call(
            "GET",
            &format!("{V3}/rooms/{room}/joined_members"),
            Some(&alice),
            None,
        )
        .await;
    assert!(joined.body["joined"].get(BOB).is_some() && joined.body["joined"].get(ALICE).is_some());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn outsiders_and_invitees_cannot_read_or_write(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    h.member("carol").await;
    let carol = h.login("carol").await;
    let room = h.group(&alice, "team", &[BOB]).await;
    let first = h.say(&alice, &room, "hello").await;
    for path in [
        format!("{V3}/rooms/{room}/state"),
        format!("{V3}/rooms/{room}/messages"),
        format!("{V3}/rooms/{room}/members"),
        format!("{V3}/rooms/{room}/event/{first}"),
        format!("{V3}/rooms/{room}/context/{first}"),
        format!("{V3}/rooms/{room}/state/m.room.name"),
    ] {
        for token in [&carol, &bob] {
            let reply = h.call("GET", &path, Some(token), None).await;
            assert_eq!(reply.status, StatusCode::FORBIDDEN, "{path}");
        }
    }
    for token in [&carol, &bob] {
        let path = format!("{V3}/rooms/{room}/send/m.room.message/t1");
        let reply = h
            .call(
                "PUT",
                &path,
                Some(token),
                Some(json!({ "msgtype": "m.text", "body": "x" })),
            )
            .await;
        assert_eq!(reply.status, StatusCode::FORBIDDEN);
    }
    let join = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/join"),
            Some(&carol),
            Some(json!({})),
        )
        .await;
    assert_eq!(join.status, StatusCode::FORBIDDEN);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn sending_is_idempotent_and_messages_page_backwards(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let path = format!("{V3}/rooms/{room}/send/m.room.message/same");
    let body = json!({ "msgtype": "m.text", "body": "once" });
    let first = h.call("PUT", &path, Some(&alice), Some(body.clone())).await;
    let second = h.call("PUT", &path, Some(&alice), Some(body)).await;
    assert_eq!(first.body["event_id"], second.body["event_id"]);
    let other = h
        .call(
            "PUT",
            &path,
            Some(&bob),
            Some(json!({ "msgtype": "m.text", "body": "bob" })),
        )
        .await;
    assert_ne!(other.body["event_id"], first.body["event_id"]);
    for index in 0..5 {
        h.say(&alice, &room, &format!("m{index}")).await;
    }
    let page = h
        .call(
            "GET",
            &format!("{V3}/rooms/{room}/messages?dir=b&limit=3"),
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(page.body["chunk"].as_array().unwrap().len(), 3);
    assert_eq!(page.body["chunk"][0]["content"]["body"], "m4");
    let end = page.body["end"].as_str().unwrap();
    let next = h
        .call(
            "GET",
            &format!("{V3}/rooms/{room}/messages?dir=b&limit=50&from={end}"),
            Some(&alice),
            None,
        )
        .await;
    let bodies: Vec<&str> = next.body["chunk"]
        .as_array()
        .unwrap()
        .iter()
        .filter_map(|event| event["content"]["body"].as_str())
        .collect();
    assert_eq!(bodies.iter().filter(|text| **text == "once").count(), 1);
    assert!(!bodies.contains(&"m4"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn power_levels_state_ownership_and_size_are_enforced(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let name = format!("{V3}/rooms/{room}/state/m.room.name");
    let denied = h
        .call("PUT", &name, Some(&bob), Some(json!({ "name": "mine" })))
        .await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);
    let forged = h
        .call(
            "PUT",
            &format!("{V3}/rooms/{room}/state/org.test/{ALICE}"),
            Some(&bob),
            Some(json!({})),
        )
        .await;
    assert_eq!(forged.status, StatusCode::FORBIDDEN);
    let own = h
        .call(
            "PUT",
            &format!("{V3}/rooms/{room}/state/org.test/{BOB}"),
            Some(&bob),
            Some(json!({})),
        )
        .await;
    assert_eq!(own.status, StatusCode::FORBIDDEN, "state_default needs 50");
    let levels = format!("{V3}/rooms/{room}/state/m.room.power_levels");
    let current = h.call("GET", &levels, Some(&alice), None).await.body;
    let mut raised = current.clone();
    raised["users"] = json!({ BOB: 50 });
    let ok = h.call("PUT", &levels, Some(&alice), Some(raised)).await;
    assert_eq!(ok.status, StatusCode::OK, "{}", ok.body);
    let allowed = h
        .call("PUT", &name, Some(&bob), Some(json!({ "name": "ours" })))
        .await;
    assert_eq!(allowed.status, StatusCode::OK);
    let mut grab = current.clone();
    grab["users"] = json!({ BOB: 100 });
    let refused = h.call("PUT", &levels, Some(&bob), Some(grab)).await;
    assert_eq!(refused.status, StatusCode::FORBIDDEN);
    let mut creator = current;
    creator["users"] = json!({ ALICE: 100 });
    let listed = h.call("PUT", &levels, Some(&alice), Some(creator)).await;
    assert_eq!(listed.status, StatusCode::BAD_REQUEST);
    let huge = "x".repeat(70_000);
    let big = h
        .call(
            "PUT",
            &format!("{V3}/rooms/{room}/send/m.room.message/big"),
            Some(&alice),
            Some(json!({ "msgtype": "m.text", "body": huge })),
        )
        .await;
    assert_eq!(big.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(big.body["errcode"], "M_TOO_LARGE");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn kick_ban_unban_follow_power_and_block_rejoining(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    h.member("carol").await;
    let carol = h.login("carol").await;
    let room = h.group(&alice, "team", &[BOB, "@carol:chat.example"]).await;
    h.join(&bob, &room).await;
    h.join(&carol, &room).await;
    let ban = |who: &str| json!({ "user_id": who });
    let by_peer = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/ban"),
            Some(&bob),
            Some(ban("@carol:chat.example")),
        )
        .await;
    assert_eq!(by_peer.status, StatusCode::FORBIDDEN);
    let kicked = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/kick"),
            Some(&alice),
            Some(ban(BOB)),
        )
        .await;
    assert_eq!(kicked.status, StatusCode::OK);
    let after_kick = h
        .call("GET", &format!("{V3}/rooms/{room}/state"), Some(&bob), None)
        .await;
    assert_eq!(
        after_kick.status,
        StatusCode::OK,
        "a kicked user still reads up to the kick"
    );
    let live = h
        .call(
            "PUT",
            &format!("{V3}/rooms/{room}/send/m.room.message/k"),
            Some(&bob),
            Some(json!({ "body": "x", "msgtype": "m.text" })),
        )
        .await;
    assert_eq!(live.status, StatusCode::FORBIDDEN);
    let banned = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/ban"),
            Some(&alice),
            Some(ban("@carol:chat.example")),
        )
        .await;
    assert_eq!(banned.status, StatusCode::OK);
    let rejoin = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/join"),
            Some(&carol),
            Some(json!({})),
        )
        .await;
    assert_eq!(rejoin.status, StatusCode::FORBIDDEN);
    let lifted = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/unban"),
            Some(&alice),
            Some(ban("@carol:chat.example")),
        )
        .await;
    assert_eq!(lifted.status, StatusCode::OK);
    let invite = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/invite"),
            Some(&alice),
            Some(ban("@carol:chat.example")),
        )
        .await;
    assert_eq!(invite.status, StatusCode::OK);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn invites_stay_inside_the_installation_and_respect_blocks(db: PgPool) {
    let (h, alice, bob) = pair(db).await;
    let room = h.group(&alice, "team", &[]).await;
    let remote = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/invite"),
            Some(&alice),
            Some(json!({ "user_id": "@eve:other.example" })),
        )
        .await;
    assert_eq!(remote.status, StatusCode::FORBIDDEN);
    let ghost = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/invite"),
            Some(&alice),
            Some(json!({ "user_id": "@ghost:chat.example" })),
        )
        .await;
    assert_eq!(ghost.status, StatusCode::NOT_FOUND);
    let a = h.cloud.users.find_by_username("alice").await.unwrap().id;
    let b = h.cloud.users.find_by_username("bob").await.unwrap().id;
    h.cloud.chat.block_user(b, a).await.unwrap();
    let blocked = h
        .call(
            "POST",
            &format!("{V3}/rooms/{room}/invite"),
            Some(&alice),
            Some(json!({ "user_id": BOB })),
        )
        .await;
    assert_eq!(blocked.status, StatusCode::FORBIDDEN);
    let dm = h
        .call(
            "POST",
            &format!("{V3}/createRoom"),
            Some(&bob),
            Some(json!({ "is_direct": true, "invite": [ALICE] })),
        )
        .await;
    assert_eq!(dm.status, StatusCode::FORBIDDEN);
    let found = h
        .call(
            "POST",
            &format!("{V3}/user_directory/search"),
            Some(&alice),
            Some(json!({ "search_term": "bo" })),
        )
        .await;
    assert_eq!(found.body["results"], json!([]));
}
