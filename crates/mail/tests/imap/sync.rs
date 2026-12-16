use crate::support::{
    Client, Server, World, deliver, fast_limits, session, start_with, token, world,
};
use acloud_mail::imap::TlsMode;
use sqlx::PgPool;
use std::time::Duration;

pub(crate) async fn second(w: &World, server: &Server) -> Client {
    let id = w.cloud.users.find_by_username("ann").await.unwrap().id;
    let secret = token(w, id).await.1;
    Client::login(server, "ann", &secret).await
}

#[sqlx::test(migrations = "../core/migrations")]
async fn exists_comes_first_and_new_mail_is_never_announced_with_an_unsolicited_fetch(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    assert!(c.select("INBOX").await.ok());

    deliver(&w, ann, "fresh").await;
    tokio::time::sleep(Duration::from_millis(300)).await;
    let noop = c.cmd("NOOP").await;
    let fetch = c.cmd("UID FETCH 1 (FLAGS)").await;

    assert!(
        noop.has("* 1 EXISTS\r\n") && !noop.has("FETCH"),
        "{}",
        noop.text
    );
    assert!(fetch.has("* 1 FETCH (UID 1 FLAGS ())"), "{}", fetch.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_11_exists_precedes_responses_that_refer_to_new_messages_during_a_fetch(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    deliver(&w, ann, "old").await;
    assert!(c.select("INBOX").await.ok());

    deliver(&w, ann, "new").await;
    let fetch = c.cmd("UID FETCH 1:* (UID FLAGS)").await;

    let exists = fetch.text.find("* 2 EXISTS").expect("EXISTS announced");
    let refers = fetch.text.find("* 2 FETCH").expect("new message fetched");
    assert!(exists < refers, "{}", fetch.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn flag_changes_and_expunges_by_another_session_reach_this_one_with_consistent_numbers(
    db: PgPool,
) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..4 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.select("INBOX").await.ok());
    let mut other = second(&w, &server).await;
    assert!(other.select("INBOX").await.ok());

    assert!(other.cmd("STORE 2 +FLAGS (\\Deleted \\Flagged)").await.ok());
    assert!(other.cmd("STORE 3 +FLAGS (\\Deleted)").await.ok());
    assert!(other.cmd("EXPUNGE").await.ok());
    let noop = c.cmd("NOOP").await;
    let fetch = c.cmd("FETCH 1:* UID").await;

    assert!(
        noop.has("* 2 EXPUNGE\r\n* 2 EXPUNGE\r\n* 2 EXISTS\r\n"),
        "{}",
        noop.text
    );
    assert!(
        fetch.has("* 1 FETCH (UID 1)") && fetch.has("* 2 FETCH (UID 4)") && !fetch.has("* 3 FETCH"),
        "{}",
        fetch.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn no_expunge_is_sent_during_a_sequence_number_fetch_but_does_during_uid_commands(
    db: PgPool,
) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..3 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.select("INBOX").await.ok());
    let mut other = second(&w, &server).await;
    assert!(other.select("INBOX").await.ok());
    assert!(other.cmd("STORE 1 +FLAGS (\\Deleted)").await.ok());
    assert!(other.cmd("EXPUNGE").await.ok());

    let plain = c.cmd("FETCH 1:3 (UID)").await;
    let by_uid = c.cmd("UID FETCH 1:3 (UID)").await;

    assert!(!plain.has("EXPUNGE"), "{}", plain.text);
    assert!(by_uid.has("* 1 EXPUNGE"), "{}", by_uid.text);
    assert!(
        by_uid.has("* 1 FETCH (UID 2)") && by_uid.has("* 2 FETCH (UID 3)"),
        "{}",
        by_uid.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn idle_pushes_arrivals_flag_changes_and_expunges_and_ends_with_done(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    deliver(&w, ann, "first").await;
    assert!(c.select("INBOX").await.ok());
    c.write(b"i1 IDLE\r\n").await;
    assert!(c.line().await.starts_with('+'));

    deliver(&w, ann, "second").await;
    let arrival = c.line().await;
    let mut other = second(&w, &server).await;
    assert!(other.select("INBOX").await.ok());
    assert!(other.cmd("STORE 1 +FLAGS (\\Seen)").await.ok());
    let flags = c.line().await;
    assert!(other.cmd("STORE 1 +FLAGS (\\Deleted)").await.ok());
    let _deleted = c.line().await;
    assert!(other.cmd("EXPUNGE").await.ok());
    let expunge = c.line().await;
    c.write(b"DONE\r\n").await;
    let done = c.until("i1").await;

    assert_eq!(arrival, "* 2 EXISTS\r\n");
    assert!(
        flags.contains("* 1 FETCH (UID 1 FLAGS (\\Seen))"),
        "{flags}"
    );
    assert_eq!(expunge, "* 1 EXPUNGE\r\n");
    assert!(done.ok(), "{}", done.tagged);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_13_done_and_the_next_command_in_one_packet_are_both_handled(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.select("INBOX").await.ok());
    c.write(b"i1 IDLE\r\n").await;
    assert!(c.line().await.starts_with('+'));

    c.write(b"DONE\r\ni2 NOOP\r\ni3 CAPABILITY\r\n").await;

    assert!(c.until("i1").await.ok());
    assert!(c.until("i2").await.ok());
    assert!(c.until("i3").await.ok());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn idle_works_without_a_selected_mailbox_and_many_idles_share_one_listener(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, _first) = session(&w, &server, "ann").await;
    let mut idlers = Vec::new();
    for _ in 0..6 {
        let mut client = second(&w, &server).await;
        assert!(client.select("INBOX").await.ok());
        client.write(b"i1 IDLE\r\n").await;
        assert!(client.line().await.starts_with('+'));
        idlers.push(client);
    }

    deliver(&w, ann, "broadcast").await;

    for client in &mut idlers {
        assert_eq!(client.line().await, "* 1 EXISTS\r\n");
    }
    assert!(w.db.size() <= 12);
}
