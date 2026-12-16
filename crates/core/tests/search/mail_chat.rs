use acloud_core::chat::Membership;
use acloud_core::mail::{AppendOptions, Role};
use acloud_core::search::Mode;
use bytes::Bytes;
use serde_json::json;
use sqlx::PgPool;

use crate::chat_common as chat;
use crate::kit::{hits, request, titles};

const CANARY: &str = "zebramail";

fn message(subject: &str, body: &str) -> Bytes {
    Bytes::from(format!(
        "From: Ann <ann@sender.example>\r\nTo: bob@here.example\r\nSubject: {subject}\r\nMessage-ID: <{}@test.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\n{body}\r\n",
        acloud_core::secret::random_token(10).to_lowercase()
    ))
}

async fn put(w: &crate::common::World, user: i64, role: Role, subject: &str, body: &str) {
    let mailbox = w.cloud.mail.mailbox_by_role(user, role).await.unwrap().id;
    w.cloud
        .mail
        .append(
            user,
            mailbox,
            message(subject, body),
            AppendOptions::default(),
        )
        .await
        .unwrap();
}

async fn ask(cloud: &acloud_core::Cloud, user: i64, query: &str) -> acloud_core::search::Answer {
    cloud
        .search
        .search(&request(user, query, Mode::Full))
        .await
        .unwrap()
}

#[sqlx::test]
async fn mail_is_found_by_its_owner_only_and_drafts_trash_and_quotes_are_not_indexed(db: PgPool) {
    let w = crate::common::world(db);
    let bob = crate::common::user(&w, "bob").await;
    let eve = crate::common::user(&w, "eve").await;
    put(
        &w,
        bob,
        Role::Inbox,
        "Forecast",
        &format!("the {CANARY} forecast\r\n> quotedsecret line\r\n-- \r\nsignaturesecret"),
    )
    .await;
    put(&w, bob, Role::Drafts, "Draft", &format!("{CANARY} draft")).await;
    put(&w, bob, Role::Trash, "Trash", &format!("{CANARY} trash")).await;
    w.cloud.search.index_now().await.unwrap();
    let mine = ask(&w.cloud, bob, CANARY).await;
    assert_eq!(titles(&mine), ["Forecast"]);
    assert!(hits(&mine)[0].snippet.is_some());
    assert!(hits(&ask(&w.cloud, bob, "quotedsecret").await).is_empty());
    assert!(hits(&ask(&w.cloud, bob, "signaturesecret").await).is_empty());
    let theirs = ask(&w.cloud, eve, CANARY).await;
    assert!(hits(&theirs).is_empty());
    assert!(!serde_json::to_string(&theirs).unwrap().contains("Forecast"));
    let instant = w
        .cloud
        .search
        .search(&request(eve, "Forecast", Mode::Instant))
        .await
        .unwrap();
    assert!(hits(&instant).is_empty());
}

#[sqlx::test]
async fn a_deleted_mail_is_hidden_at_once_and_unindexed_later(db: PgPool) {
    let w = crate::common::world(db);
    let bob = crate::common::user(&w, "bob").await;
    put(&w, bob, Role::Inbox, "Moving", &format!("{CANARY} moving")).await;
    w.cloud.search.index_now().await.unwrap();
    assert_eq!(hits(&ask(&w.cloud, bob, CANARY).await).len(), 1);
    sqlx::query("UPDATE mail_mailbox_messages SET is_deleted = TRUE")
        .execute(&w.db)
        .await
        .unwrap();
    assert!(hits(&ask(&w.cloud, bob, CANARY).await).is_empty());
    w.cloud.search.index_now().await.unwrap();
    let left: i64 = sqlx::query_scalar("SELECT count(*) FROM search_doc WHERE kind = 4")
        .fetch_one(&w.db)
        .await
        .unwrap();
    assert_eq!(left, 0);
}

#[sqlx::test]
async fn chat_follows_joined_history_visibility_and_leaving_hides_it(db: PgPool) {
    let s = chat::setup(db).await;
    let ann = chat::user(&s, "ann").await;
    let bob = chat::user(&s, "bob").await;
    let carol = chat::user(&s, "carol").await;
    let room = chat::create_room(&s, "r", ("ann", ann)).await;
    chat::say(&s, &room, "ann", "zebrachat before bob came").await;
    chat::change_member(&s, &room, "ann", ("bob", bob), Membership::Invite).await;
    chat::say(&s, &room, "ann", "zebrachat while bob is invited").await;
    chat::change_member(&s, &room, "bob", ("bob", bob), Membership::Join).await;
    chat::say(&s, &room, "bob", "zebrachat bob is here").await;
    s.cloud.search.index_now().await.unwrap();
    let bobs = ask(&s.cloud, bob, "zebrachat").await;
    assert_eq!(titles(&bobs), ["zebrachat bob is here"]);
    assert_eq!(hits(&ask(&s.cloud, ann, "zebrachat").await).len(), 3);
    assert!(hits(&ask(&s.cloud, carol, "zebrachat").await).is_empty());
    chat::change_member(&s, &room, "bob", ("bob", bob), Membership::Leave).await;
    assert!(hits(&ask(&s.cloud, bob, "zebrachat").await).is_empty());
}

#[sqlx::test]
async fn an_encrypted_room_is_purged_and_never_indexed_again(db: PgPool) {
    let s = chat::setup(db).await;
    let ann = chat::user(&s, "ann").await;
    let room = chat::create_room(&s, "e", ("ann", ann)).await;
    chat::say(&s, &room, "ann", "zebraplain before encryption").await;
    s.cloud.search.index_now().await.unwrap();
    assert_eq!(hits(&ask(&s.cloud, ann, "zebraplain").await).len(), 1);
    chat::set_state(
        &s,
        &room,
        "ann",
        "m.room.encryption",
        json!({"algorithm": "m.megolm.v1.aes-sha2"}),
    )
    .await;
    assert!(hits(&ask(&s.cloud, ann, "zebraplain").await).is_empty());
    chat::say(&s, &room, "ann", "zebracipher after encryption").await;
    s.cloud.search.index_now().await.unwrap();
    let docs: i64 = sqlx::query_scalar("SELECT count(*) FROM search_doc WHERE kind = 5")
        .fetch_one(&s.db)
        .await
        .unwrap();
    assert_eq!(docs, 0);
    assert!(hits(&ask(&s.cloud, ann, "zebracipher").await).is_empty());
}

#[sqlx::test]
async fn edits_replace_the_text_and_redactions_remove_it(db: PgPool) {
    let s = chat::setup(db).await;
    let ann = chat::user(&s, "ann").await;
    let room = chat::create_room(&s, "x", ("ann", ann)).await;
    let first = chat::say(&s, &room, "ann", "quasar wording").await;
    s.cloud.search.index_now().await.unwrap();
    let original: String =
        sqlx::query_scalar("SELECT event_id FROM chat_events WHERE stream_pos = $1")
            .bind(first.stream_pos)
            .fetch_one(&s.db)
            .await
            .unwrap();
    chat::append(&s, &room, |head| {
        chat::event(
            head,
            "m.room.message",
            None,
            &chat::mxid("ann"),
            json!({"msgtype": "m.text", "body": "* edit", "m.new_content": {"msgtype": "m.text", "body": "tundra wording"},
                   "m.relates_to": {"rel_type": "m.replace", "event_id": original}}),
        )
    })
    .await;
    s.cloud.search.index_now().await.unwrap();
    assert!(hits(&ask(&s.cloud, ann, "quasar").await).is_empty());
    assert_eq!(hits(&ask(&s.cloud, ann, "tundra").await).len(), 1);
    sqlx::query("UPDATE chat_events SET redacted_by = '$redaction' WHERE stream_pos = $1")
        .bind(first.stream_pos)
        .execute(&s.db)
        .await
        .unwrap();
    s.cloud.search.index_now().await.unwrap();
    assert!(hits(&ask(&s.cloud, ann, "tundra").await).is_empty());
}
