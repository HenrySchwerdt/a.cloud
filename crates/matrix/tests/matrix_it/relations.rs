use axum::http::StatusCode;
use serde_json::{Value, json};
use sqlx::PgPool;

use crate::common::Harness;

const V3: &str = "/_matrix/client/v3";
const BOB: &str = "@bob:chat.example";

struct Chat {
    h: Harness,
    alice: String,
    bob: String,
    room: String,
    root: String,
}

async fn chat(db: PgPool) -> Chat {
    let h = Harness::new(db).await;
    h.member("alice").await;
    h.member("bob").await;
    let alice = h.login("alice").await;
    let bob = h.login("bob").await;
    let room = h.group(&alice, "team", &[BOB]).await;
    h.join(&bob, &room).await;
    let root = h.say(&alice, &room, "root").await;
    Chat {
        h,
        alice,
        bob,
        room,
        root,
    }
}

async fn relate(c: &Chat, token: &str, kind: &str, txn: &str, relation: Value) -> String {
    let path = format!("{V3}/rooms/{}/send/{kind}/{txn}", c.room);
    let content = if kind == "m.reaction" {
        json!({ "m.relates_to": relation })
    } else {
        json!({ "msgtype": "m.text", "body": txn, "m.relates_to": relation })
    };
    let reply = c.h.call("PUT", &path, Some(token), Some(content)).await;
    assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    reply.body["event_id"].as_str().unwrap().to_owned()
}

fn thread(root: &str) -> Value {
    json!({ "rel_type": "m.thread", "event_id": root })
}

fn bodies(chunk: &Value) -> Vec<String> {
    chunk["chunk"]
        .as_array()
        .unwrap()
        .iter()
        .map(|event| {
            event["content"]["body"]
                .as_str()
                .unwrap_or("reaction")
                .to_owned()
        })
        .collect()
}

#[sqlx::test(migrations = "../core/migrations")]
async fn relations_filter_by_type_page_and_direction(db: PgPool) {
    let c = chat(db).await;
    relate(&c, &c.bob, "m.room.message", "t1", thread(&c.root)).await;
    relate(&c, &c.alice, "m.room.message", "t2", thread(&c.root)).await;
    let like = json!({ "rel_type": "m.annotation", "event_id": c.root, "key": "+1" });
    relate(&c, &c.bob, "m.reaction", "like", like).await;
    let base = format!("{V3}/rooms/{}/relations/{}", c.room, c.root);
    let all = c.h.call("GET", &base, Some(&c.alice), None).await;
    assert_eq!(bodies(&all.body), vec!["reaction", "t2", "t1"]);
    let threads =
        c.h.call("GET", &format!("{base}/m.thread"), Some(&c.alice), None)
            .await;
    assert_eq!(bodies(&threads.body), vec!["t2", "t1"]);
    let reactions =
        c.h.call(
            "GET",
            &format!("{base}/m.annotation/m.reaction"),
            Some(&c.alice),
            None,
        )
        .await;
    assert_eq!(bodies(&reactions.body), vec!["reaction"]);
    let forward =
        c.h.call(
            "GET",
            &format!("{base}/m.thread?dir=f&limit=1"),
            Some(&c.alice),
            None,
        )
        .await;
    assert_eq!(bodies(&forward.body), vec!["t1"]);
    let next = forward.body["next_batch"].as_str().unwrap();
    let second =
        c.h.call(
            "GET",
            &format!("{base}/m.thread?dir=f&limit=5&from={next}"),
            Some(&c.alice),
            None,
        )
        .await;
    assert_eq!(bodies(&second.body), vec!["t2"]);
    assert!(second.body.get("next_batch").is_none());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn recursion_reaches_children_of_children_and_outsiders_are_refused(db: PgPool) {
    let c = chat(db).await;
    let reply = relate(&c, &c.bob, "m.room.message", "t1", thread(&c.root)).await;
    let like = json!({ "rel_type": "m.annotation", "event_id": reply, "key": "x" });
    relate(&c, &c.alice, "m.reaction", "deep", like).await;
    let base = format!("{V3}/rooms/{}/relations/{}", c.room, c.root);
    let flat = c.h.call("GET", &base, Some(&c.alice), None).await;
    assert_eq!(bodies(&flat.body), vec!["t1"]);
    let deep =
        c.h.call("GET", &format!("{base}?recurse=true"), Some(&c.alice), None)
            .await;
    assert_eq!(bodies(&deep.body), vec!["reaction", "t1"]);
    assert_eq!(deep.body["recursion_depth"], 3);
    c.h.member("carol").await;
    let carol = c.h.login("carol").await;
    let outsider = c.h.call("GET", &base, Some(&carol), None).await;
    assert_eq!(outsider.status, StatusCode::FORBIDDEN);
    let missing =
        c.h.call(
            "GET",
            &format!("{V3}/rooms/{}/relations/$nope", c.room),
            Some(&c.alice),
            None,
        )
        .await;
    assert_eq!(missing.status, StatusCode::NOT_FOUND);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn threads_list_roots_with_a_summary_and_honour_participation(db: PgPool) {
    let c = chat(db).await;
    let other = c.h.say(&c.alice, &c.room, "alice only").await;
    relate(&c, &c.alice, "m.room.message", "a1", thread(&other)).await;
    relate(&c, &c.bob, "m.room.message", "b1", thread(&c.root)).await;
    relate(&c, &c.alice, "m.room.message", "b2", thread(&c.root)).await;
    let path = format!("{V3}/rooms/{}/threads", c.room);
    let listed = c.h.call("GET", &path, Some(&c.bob), None).await;
    let chunk = listed.body["chunk"].as_array().unwrap();
    assert_eq!(chunk.len(), 2);
    assert_eq!(chunk[0]["event_id"], c.root.as_str());
    let summary = &chunk[0]["unsigned"]["m.relations"]["m.thread"];
    assert_eq!(summary["count"], 2);
    assert_eq!(summary["latest_event"]["content"]["body"], "b2");
    assert_eq!(summary["current_user_participated"], true);
    assert_eq!(
        chunk[1]["unsigned"]["m.relations"]["m.thread"]["current_user_participated"],
        false
    );
    let mine =
        c.h.call(
            "GET",
            &format!("{path}?include=participated"),
            Some(&c.bob),
            None,
        )
        .await;
    assert_eq!(mine.body["chunk"].as_array().unwrap().len(), 1);
    let paged =
        c.h.call("GET", &format!("{path}?limit=1"), Some(&c.bob), None)
            .await;
    assert_eq!(paged.body["chunk"].as_array().unwrap().len(), 1);
    let next = paged.body["next_batch"].as_str().unwrap();
    let rest =
        c.h.call(
            "GET",
            &format!("{path}?limit=5&from={next}"),
            Some(&c.bob),
            None,
        )
        .await;
    assert_eq!(rest.body["chunk"][0]["event_id"], other.as_str());
}
