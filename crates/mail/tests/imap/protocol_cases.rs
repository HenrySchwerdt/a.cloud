use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

use crate::support::{fast_limits, session, start_with, world};

async fn ready(w: &crate::support::World) -> (crate::support::Server, crate::client::Client) {
    let server = start_with(w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(w, &server, "ann").await;
    assert!(c.put("INBOX", "seed").await.ok());
    (server, c)
}

async fn expect(c: &mut crate::client::Client, verdict: &str, command: &str) {
    let reply = c.cmd(command).await;
    let got = reply
        .tagged
        .split(' ')
        .nth(1)
        .unwrap_or_default()
        .to_lowercase();
    assert_eq!(got, verdict, "{command}: {}", reply.tagged);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn create_refuses_what_the_rfc_and_real_clients_expect_to_fail(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = ready(&w).await;

    for command in [
        "create inbox",
        "create Inbox",
        "create .",
        "create ..",
        "create legit/..",
        "create /bad/root",
        "create bad//root",
        "create \"\"",
    ] {
        expect(&mut c, "no", command).await;
    }
    for command in [
        "create ...",
        "create inbox/a/c",
        "create \"test#\"",
        "create mailbox/",
    ] {
        expect(&mut c, "ok", command).await;
    }
    expect(&mut c, "no", "create inbox/a/c").await;
    expect(&mut c, "bad", "create").await;
    let list = c.cmd("LIST \"\" \"Inbox*\"").await;
    assert!(
        list.has("\"INBOX/a\"") || list.has("\"INBOX/a/c\""),
        "{}",
        list.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn delete_and_rename_report_the_codes_clients_rely_on(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = ready(&w).await;
    assert!(c.cmd("CREATE a/b").await.ok());
    assert!(c.cmd("CREATE msgs").await.ok());
    assert!(c.put("msgs", "inside").await.ok());

    for (verdict, command) in [
        ("bad", "delete"),
        ("no", "delete inbox"),
        ("no", "delete nonexistent"),
        ("no", "delete \"nonexistent\""),
    ] {
        expect(&mut c, verdict, command).await;
    }
    assert!(c.cmd("SUBSCRIBE msgs").await.ok());
    let children = c.cmd("DELETE a").await;
    assert!(
        children.no() && children.tagged.contains("HASCHILDREN"),
        "{}",
        children.tagged
    );
    assert!(c.cmd("DELETE a/b").await.ok());
    expect(&mut c, "no", "delete a/b").await;
    expect(&mut c, "ok", "delete a").await;
    expect(&mut c, "ok", "delete msgs").await;

    for (verdict, command) in [
        ("bad", "rename"),
        ("bad", "rename x"),
        ("no", "rename doesnotexist newbox"),
    ] {
        expect(&mut c, verdict, command).await;
    }
    let missing = c.cmd("rename doesnotexist newbox").await;
    assert!(missing.tagged.contains("NONEXISTENT"), "{}", missing.tagged);
    assert!(c.cmd("CREATE a/b/c").await.ok());
    for command in ["rename a/b/c a/b", "rename a/b a"] {
        let reply = c.cmd(command).await;
        assert!(
            reply.no() && reply.tagged.contains("ALREADYEXISTS"),
            "{command}: {}",
            reply.tagged
        );
    }
    assert!(c.cmd("rename a/b x/y").await.ok());
    let list = c.cmd("LIST \"\" \"x*\"").await;
    assert!(
        list.has("\"x/y/c\"") && list.has("\"x/y\"") && list.has("\"x\""),
        "{}",
        list.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn malformed_arguments_are_bad_and_never_change_state(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = ready(&w).await;
    assert!(c.select("INBOX").await.ok());

    for command in [
        "append",
        "append inbox",
        "append inbox \"test\"",
        "append inbox (\\Badflag) {1+}\r\nx",
        "append inbox () \"bad time\" {1+}\r\nx",
        "status",
        "status inbox",
        "status inbox ()",
        "status inbox (uidvalidity) extra",
        "status inbox (unknown)",
        "store",
        "store 1",
        "store 1 +",
        "store 1 -",
        "store 1 flags",
        "expunge leftover",
        "uid expunge",
        "uid expunge 1 leftover",
        "unselect bogus",
        "subscribe",
        "select",
        "examine",
        "search return (unknown) all",
        "fetch 1",
        "fetch 1 ()",
        "copy 1",
        "uid move 1",
    ] {
        expect(&mut c, "bad", command).await;
    }
    for command in [
        "status expungebox (messages)",
        "select bogus",
        "examine bogus",
        "search charset unknown text mox",
    ] {
        expect(&mut c, "no", command).await;
    }
    assert!(c.cmd("NOOP").await.ok());
    assert!(c.select("INBOX").await.has("1 EXISTS"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn append_with_flags_and_date_is_visible_to_a_second_session_and_unknown_boxes_say_trycreate(
    db: PgPool,
) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (ann, mut first) = session(&w, &server, "ann").await;
    let secret = crate::support::token(&w, ann).await.1;
    let mut watcher = crate::client::Client::login(&server, "ann", &secret).await;
    assert!(watcher.select("INBOX").await.ok());

    let missing = first
        .append_raw("nobox", "(\\Seen) \" 1-Jan-2022 10:10:00 +0100\"", "x")
        .await;
    let added = first
        .append_raw(
            "inbox",
            "(\\Seen Label1 $label2) \" 1-Jan-2022 10:10:00 +0100\"",
            "Subject: x\r\n\r\nx",
        )
        .await;
    let noop = watcher.cmd("NOOP").await;
    let fetch = watcher.cmd("FETCH 1 (FLAGS INTERNALDATE)").await;

    assert!(
        missing.no() && missing.tagged.contains("TRYCREATE"),
        "{}",
        missing.tagged
    );
    assert!(added.tagged.contains("[APPENDUID "), "{}", added.tagged);
    assert!(noop.has("* 1 EXISTS"), "{}", noop.text);
    assert!(
        fetch.has("\\Seen") && fetch.has("label1") && fetch.has("$label2"),
        "{}",
        fetch.text
    );
    assert!(
        fetch.has("INTERNALDATE \"01-Jan-2022 09:10:00 +0000\""),
        "{}",
        fetch.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn examine_refuses_writes_and_expunge_needs_a_writable_mailbox(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = ready(&w).await;
    assert!(c.cmd("EXAMINE INBOX").await.has("[READ-ONLY]"));

    for command in [
        "expunge",
        "uid expunge 1",
        "store 1 +flags (\\Seen)",
        "move 1 Trash",
    ] {
        expect(&mut c, "no", command).await;
    }
    expect(&mut c, "ok", "copy 1 Trash").await;
    expect(&mut c, "ok", "unselect").await;
    expect(&mut c, "bad", "fetch 1 all").await;
}

#[sqlx::test(migrations = "../core/migrations")]
async fn multiappend_stores_all_messages_or_none_and_reports_the_uid_set(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = ready(&w).await;
    assert!(c.cmd("CAPABILITY").await.has("MULTIAPPEND"));

    c.write(b"m1 APPEND inbox (\\Seen) {20+}\r\nSubject: one\r\n\r\nx\r\n {20+}\r\nSubject: two\r\n\r\ny\r\n\r\n").await;
    let both = c.until("m1").await;
    c.write(b"m2 APPEND inbox {20+}\r\nSubject: tre\r\n\r\nz\r\n {0+}\r\n\r\n")
        .await;
    let empty = c.until("m2").await;
    let status = c.cmd("STATUS INBOX (MESSAGES UIDNEXT)").await;

    assert!(
        both.ok() && both.tagged.contains("APPENDUID") && both.tagged.ends_with("APPEND completed"),
        "{}",
        both.tagged
    );
    assert!(both.tagged.contains(" 2:3]"), "{}", both.tagged);
    assert!(empty.no(), "{}", empty.tagged);
    assert!(
        status.has("MESSAGES 3") && status.has("UIDNEXT 4"),
        "{}",
        status.text
    );
}
