use crate::support::{Client, deliver, fast_limits, session, start_with, token, world};
use crate::sync::second;
use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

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
