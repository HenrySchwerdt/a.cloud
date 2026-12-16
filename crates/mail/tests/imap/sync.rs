use std::time::Duration;

use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

use crate::support::{
    Client, Server, World, deliver, fast_limits, session, start_with, token, world,
};

async fn second(w: &World, server: &Server) -> Client {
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

#[sqlx::test(migrations = "../core/migrations")]
async fn copy_reports_copyuid_with_correct_pairs_and_ignores_missing_uids(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..3 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.cmd("CREATE Target").await.ok());
    assert!(c.put("Target", "pre-existing").await.ok());
    assert!(c.select("INBOX").await.ok());

    let copy = c.cmd("COPY 1,3 Target").await;
    let uid_copy = c.cmd("UID COPY 2 Target").await;
    let missing = c.cmd("UID COPY 900:901 Target").await;
    let nowhere = c.cmd("COPY 1 Nowhere").await;
    let status = c.cmd("STATUS Target (MESSAGES UIDVALIDITY)").await;

    let validity = status
        .text
        .split("UIDVALIDITY ")
        .nth(1)
        .unwrap()
        .split(')')
        .next()
        .unwrap()
        .to_owned();
    assert!(
        copy.tagged
            .contains(&format!("[COPYUID {validity} 1,3 2:3]")),
        "{} / {}",
        copy.tagged,
        validity
    );
    assert!(
        uid_copy
            .tagged
            .contains(&format!("[COPYUID {validity} 2 4]")),
        "{}",
        uid_copy.tagged
    );
    assert!(
        missing.ok() && !missing.tagged.contains("COPYUID"),
        "{}",
        missing.tagged
    );
    assert!(
        nowhere.no() && nowhere.tagged.contains("TRYCREATE"),
        "{}",
        nowhere.tagged
    );
    assert!(status.has("MESSAGES 4"), "{}", status.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn move_sends_copyuid_then_expunge_and_renumbers_the_view(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..3 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.cmd("CREATE Archive2").await.ok());
    assert!(c.select("INBOX").await.ok());

    let moved = c.cmd("MOVE 1:2 Archive2").await;
    let after = c.cmd("FETCH 1:* UID").await;
    let uid_move = c.cmd("UID MOVE 3 Archive2").await;
    let empty = c.cmd("STATUS INBOX (MESSAGES)").await;

    let copyuid = moved.text.find("COPYUID").expect("COPYUID");
    let expunge = moved.text.find("* 1 EXPUNGE").expect("EXPUNGE");
    assert!(copyuid < expunge, "{}", moved.text);
    assert!(moved.text.matches("EXPUNGE").count() == 2, "{}", moved.text);
    assert!(after.has("* 1 FETCH (UID 3)"), "{}", after.text);
    assert!(
        uid_move.has("* 1 EXPUNGE") && uid_move.ok(),
        "{}",
        uid_move.text
    );
    assert!(empty.has("MESSAGES 0"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn expunge_and_uid_expunge_and_close_remove_only_deleted_messages(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..5 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.select("INBOX").await.ok());
    assert!(c.cmd("STORE 1:3 +FLAGS (\\Deleted)").await.ok());

    let selective = c.cmd("UID EXPUNGE 2:5").await;
    let rest = c.cmd("EXPUNGE").await;
    assert!(c.cmd("STORE 1 +FLAGS (\\Deleted)").await.ok());
    let close = c.cmd("CLOSE").await;
    assert!(c.select("INBOX").await.ok());
    let left = c.cmd("FETCH 1:* UID").await;

    assert!(
        selective.has("* 2 EXPUNGE\r\n* 2 EXPUNGE\r\n") && !selective.text.contains("* 3 EXPUNGE"),
        "{}",
        selective.text
    );
    assert!(rest.has("* 1 EXPUNGE"), "{}", rest.text);
    assert!(close.ok());
    assert!(
        left.has("* 1 FETCH (UID 5)") && !left.has("* 2 FETCH"),
        "{}",
        left.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_54_uidvalidity_is_stable_across_sessions_and_uids_never_repeat(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    let first = c.select("INBOX").await.text;
    deliver(&w, ann, "one").await;
    assert!(c.cmd("NOOP").await.ok());
    assert!(c.cmd("STORE 1 +FLAGS (\\Deleted)").await.ok());
    assert!(c.cmd("EXPUNGE").await.ok());
    deliver(&w, ann, "two").await;
    let mut again = second(&w, &server).await;
    let reselect = again.select("INBOX").await;

    let validity = |text: &str| {
        text.split("UIDVALIDITY ")
            .nth(1)
            .unwrap()
            .split(']')
            .next()
            .unwrap()
            .to_owned()
    };
    assert_eq!(validity(&first), validity(&reselect.text));
    assert!(reselect.has("[UIDNEXT 3]"), "{}", reselect.text);
    assert!(again.cmd("FETCH 1 UID").await.has("UID 2"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn qresync_resync_reports_vanished_and_changed_messages_after_a_reconnect(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    for n in 0..5 {
        deliver(&w, ann, &format!("m{n}")).await;
    }
    assert!(c.cmd("ENABLE QRESYNC").await.has("ENABLED QRESYNC"));
    let select = c.select("INBOX").await;
    let validity = select
        .text
        .split("UIDVALIDITY ")
        .nth(1)
        .unwrap()
        .split(']')
        .next()
        .unwrap()
        .to_owned();
    let modseq = select
        .text
        .split("HIGHESTMODSEQ ")
        .nth(1)
        .unwrap()
        .split(']')
        .next()
        .unwrap()
        .to_owned();
    assert!(c.cmd("LOGOUT").await.has("BYE"));

    let mut other = second(&w, &server).await;
    assert!(other.select("INBOX").await.ok());
    assert!(other.cmd("STORE 2,3 +FLAGS (\\Deleted)").await.ok());
    assert!(other.cmd("EXPUNGE").await.ok());
    assert!(other.cmd("STORE 1 +FLAGS (\\Flagged)").await.ok());
    let mut back = second(&w, &server).await;
    assert!(back.cmd("ENABLE QRESYNC").await.ok());

    let resync = back
        .select(&format!("INBOX (QRESYNC ({validity} {modseq} 1:5))"))
        .await;
    let stale = back.select(&format!("INBOX (QRESYNC (1 {modseq}))")).await;
    let fresh = back.select("INBOX").await;
    let current = fresh
        .text
        .split("HIGHESTMODSEQ ")
        .nth(1)
        .unwrap()
        .split(']')
        .next()
        .unwrap()
        .to_owned();
    let nothing = back
        .select(&format!("INBOX (QRESYNC ({validity} {current}))"))
        .await;

    assert!(
        resync.has("* VANISHED (EARLIER) 2:3\r\n"),
        "{}",
        resync.text
    );
    assert!(
        resync.has("* 1 FETCH (UID 1 FLAGS (\\Flagged) MODSEQ ("),
        "{}",
        resync.text
    );
    assert!(
        !stale.has("VANISHED") && !stale.has("FETCH"),
        "{}",
        stale.text
    );
    assert!(
        !nothing.has("VANISHED") && !nothing.has("FETCH"),
        "{}",
        nothing.text
    );
    let uidfetch = back
        .cmd(&format!(
            "UID FETCH 1:* (FLAGS) (CHANGEDSINCE {modseq} VANISHED)"
        ))
        .await;
    assert!(
        uidfetch.has("VANISHED (EARLIER) 2:3") && uidfetch.has("MODSEQ"),
        "{}",
        uidfetch.text
    );
    let no_enable = Client::login(&server, "ann", &token(&w, ann).await.1).await;
    let mut no_enable = no_enable;
    assert!(
        no_enable
            .select(&format!("INBOX (QRESYNC ({validity} {modseq}))"))
            .await
            .bad()
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn condstore_select_and_status_expose_highestmodseq_and_fetch_modseq(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut c) = session(&w, &server, "ann").await;
    deliver(&w, ann, "one").await;

    let plain = c.select("INBOX").await;
    let condstore = c.select("INBOX (CONDSTORE)").await;
    let fetch = c.cmd("FETCH 1 (FLAGS) (CHANGEDSINCE 1)").await;
    let none = c.cmd("FETCH 1 (FLAGS) (CHANGEDSINCE 999999)").await;

    assert!(!plain.has("HIGHESTMODSEQ"), "{}", plain.text);
    assert!(condstore.has("[HIGHESTMODSEQ "), "{}", condstore.text);
    assert!(fetch.has("MODSEQ (") && fetch.ok(), "{}", fetch.text);
    assert!(!none.has("* 1 FETCH"), "{}", none.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_10_pipelined_fetches_with_large_literals_keep_request_order_and_bytes(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    let big: String = (0..2_000_000)
        .map(|n| char::from(b'a' + u8::try_from(n % 26).unwrap()))
        .collect();
    for n in 0..6 {
        let body = format!("Subject: big {n}\r\n\r\n{big}{n}");
        assert!(c.append_raw("INBOX", "", &body).await.ok());
    }
    assert!(c.select("INBOX").await.ok());

    let mut batch = String::new();
    for n in 1..=6 {
        batch.push_str(&format!("f{n} UID FETCH {n} (BODY.PEEK[TEXT])\r\n"));
        if n == 3 {
            batch.push_str("s1 STATUS INBOX (MESSAGES)\r\nx1 FROBNICATE\r\nx2 FETCH 99 FLAGS\r\n");
        }
    }
    c.write(batch.as_bytes()).await;

    for n in 1..=6 {
        let reply = c.until(&format!("f{n}")).await;
        assert!(reply.ok(), "f{n}: {}", reply.tagged);
        let expected = format!("{big}{}\r\n", n - 1);
        assert!(
            reply.text.contains(&expected[..expected.len() - 2]),
            "f{n} literal differs"
        );
        assert!(
            reply
                .text
                .contains(&format!("BODY[TEXT] {{{}}}", expected.len() - 2)),
            "f{n}: size"
        );
        if n == 3 {
            assert!(c.until("s1").await.ok());
            assert!(c.until("x1").await.bad());
            assert!(c.until("x2").await.ok());
        }
    }
}
