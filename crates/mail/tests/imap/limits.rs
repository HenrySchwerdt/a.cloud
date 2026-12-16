use std::time::{Duration, Instant};

use acloud_mail::imap::{Limits, TlsMode};
use sqlx::PgPool;
use tokio::io::AsyncWriteExt;

use crate::support::{Client, fast_limits, session, start_with, token, user, world};

async fn drain_until_closed(client: &mut Client) -> String {
    let mut seen = String::new();
    let deadline = Instant::now() + Duration::from_secs(10);
    while Instant::now() < deadline {
        match client.try_line().await {
            Some(line) => seen.push_str(&line),
            None => return seen,
        }
    }
    seen
}

async fn flood(client: &mut Client, chunk: &[u8], times: usize) -> bool {
    for _ in 0..times {
        if client.reader.get_mut().write_all(chunk).await.is_err() {
            return true;
        }
    }
    client.reader.get_mut().flush().await.is_err()
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_01_unbounded_atoms_quoted_strings_and_literals_close_the_connection(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    for payload in [
        vec![b'a'; 1 << 16],
        b"a1 LOGIN \""
            .iter()
            .copied()
            .chain(vec![b'q'; 1 << 16])
            .collect(),
        b"a1 LOGIN {4294967295+}\r\n".to_vec(),
    ] {
        let mut client = Client::connect(&server).await;
        client.try_write(&payload).await;
        let _ = flood(&mut client, &vec![b'z'; 4096], 64).await;
        let seen = drain_until_closed(&mut client).await;
        assert!(seen.contains("BYE") || seen.is_empty(), "{seen}");
        assert!(client.closed().await);
    }
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_06_floods_of_empty_tokens_end_at_the_request_limit_before_and_after_login(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut before = Client::connect(&server).await;
    before.try_write(b"a1 LOGIN ").await;
    flood(&mut before, b"\"\" ", 4000).await;
    before.try_write(b"\r\n").await;
    let seen = drain_until_closed(&mut before).await;
    assert!(seen.contains("BYE"), "{seen}");

    let (_, mut after) = session(&w, &server, "ann").await;
    after.try_write(b"a1 SEARCH ").await;
    flood(&mut after, b"( ", 40_000).await;
    after.try_write(b"\r\n").await;
    let seen = drain_until_closed(&mut after).await;
    assert!(seen.contains("BYE"), "{seen}");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_30_literal_rules_before_and_after_login(db: PgPool) {
    let w = world(db);
    let limits = Limits {
        message_bytes: 4096,
        ..fast_limits()
    };
    let server = start_with(&w, TlsMode::Implicit, limits).await;
    let (_, mut c) = session(&w, &server, "ann").await;

    c.write(b"a1 APPEND INBOX {5000}\r\n").await;
    let toobig = c.line().await;
    assert!(
        toobig.starts_with("a1 NO") && toobig.contains("TOOBIG"),
        "{toobig}"
    );
    c.write(b"a2 LOGIN {1}\r\n").await;
    let cont = c.line().await;
    assert!(
        cont.starts_with("a2 BAD") || cont.starts_with('+'),
        "{cont}"
    );

    let mut other = Client::connect(&server).await;
    other.write(b"b1 LOGIN {300}\r\n").await;
    let refused = other.line().await;
    assert!(refused.contains("TOOBIG"), "{refused}");

    let mut nonsync = Client::connect(&server).await;
    nonsync.write(b"b1 LOGIN {9999+}\r\n").await;
    let seen = drain_until_closed(&mut nonsync).await;
    assert!(seen.contains("BYE"), "{seen}");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_14_im_33_search_nesting_is_capped_at_32_levels_without_crashing(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.select("INBOX").await.ok());
    let nest = |depth: usize| format!("SEARCH {}ALL{}", "NOT ".repeat(depth), "");

    let ok = c.cmd(&nest(31)).await;
    let bad = c.cmd(&nest(40)).await;
    let parens = c
        .cmd(&format!("SEARCH {}ALL{}", "(".repeat(33), ")".repeat(33)))
        .await;
    let ors = c
        .cmd(&format!("SEARCH {}ALL ALL", "OR ALL ".repeat(30)))
        .await;

    assert!(ok.ok(), "{}", ok.tagged);
    assert!(bad.bad(), "{}", bad.tagged);
    assert!(parens.bad(), "{}", parens.tagged);
    assert!(ors.ok(), "{}", ors.tagged);
    let mut deep = Client::connect(&server).await;
    let (_, secret) = (
        0,
        token(&w, w.cloud.users.find_by_username("ann").await.unwrap().id)
            .await
            .1,
    );
    assert!(deep.cmd(&format!("LOGIN ann {secret}")).await.ok());
    assert!(deep.select("INBOX").await.ok());
    deep.try_write(format!("d1 SEARCH {}\r\n", "(".repeat(100_000)).as_bytes())
        .await;
    let seen = drain_until_closed(&mut deep).await;
    assert!(seen.contains("BYE") || seen.contains("BAD"), "{seen}");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_34_pathological_sequence_sets_are_validated(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.put("INBOX", "one").await.ok());
    assert!(c.select("INBOX").await.ok());

    for bad in [
        "0",
        "-1",
        "1:0",
        "0:*",
        "abc",
        "1,,2",
        "4294967296",
        "1:2:3",
        "",
    ] {
        let reply = c.cmd(&format!("FETCH {bad} FLAGS")).await;
        assert!(reply.bad(), "{bad}: {}", reply.tagged);
    }
    let many: String = (0..1500)
        .map(|n| (n + 1).to_string())
        .collect::<Vec<_>>()
        .join(",");
    let too_many = c.cmd(&format!("FETCH {many} FLAGS")).await;
    assert!(too_many.bad(), "{}", too_many.tagged);
    for good in [
        "*:*",
        "1:*",
        "*:1",
        "4294967295:1",
        "1,1,1,1",
        "1:2,2:3,3:4",
    ] {
        let reply = c.cmd(&format!("FETCH {good} FLAGS")).await;
        assert!(reply.ok(), "{good}: {}", reply.tagged);
    }
    let beyond = c.cmd("UID FETCH 9000:9100 FLAGS").await;
    assert!(
        beyond.ok() && !beyond.text.contains("FETCH"),
        "{}",
        beyond.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_50_tags_and_states_are_validated(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let mut c = Client::connect(&server).await;

    for tag in ["+x", "a(b", "a)b", "a{b", "a%b", "a*b", "a\\b", "a\"b"] {
        c.write(format!("{tag} NOOP\r\n").as_bytes()).await;
        let line = c.line().await;
        assert!(line.contains(" BAD "), "{tag}: {line}");
    }
    c.write(format!("{} NOOP\r\n", "t".repeat(2000)).as_bytes())
        .await;
    assert!(c.line().await.starts_with("* BAD"));
    c.write(b" NOOP\r\n").await;
    assert!(c.line().await.contains(" BAD "));

    let unauth = c.select("INBOX").await;
    let fetch = c.cmd("FETCH 1 FLAGS").await;
    let unknown = c.cmd("FROBNICATE").await;
    let idle_arg = c.cmd("NOOP extra").await;

    assert!(unauth.bad() && fetch.bad() && unknown.bad() && idle_arg.bad());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_08_a_failed_select_closes_the_previous_selection(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.select("INBOX").await.ok());

    let failed = c.select("nonexistent").await;
    let expunge = c.cmd("EXPUNGE").await;

    assert!(failed.no(), "{}", failed.tagged);
    assert!(expunge.bad(), "{}", expunge.tagged);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_07_recent_cannot_be_set_by_store_or_append(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.put("INBOX", "one").await.ok());
    assert!(c.select("INBOX").await.ok());

    let store = c.cmd("STORE 1 +FLAGS (\\Recent)").await;
    let append = c
        .append_raw("INBOX", "(\\Recent)", "Subject: x\r\n\r\ny")
        .await;
    let star = c.cmd("STORE 1 +FLAGS (\\*)").await;

    assert!(
        store.bad() && append.bad() && star.bad(),
        "{} {} {}",
        store.tagged,
        append.tagged,
        star.tagged
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_52_idle_accepts_only_done_and_keeps_the_session(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    assert!(c.select("INBOX").await.ok());

    c.write(b"i1 IDLE\r\n").await;
    assert!(c.line().await.starts_with('+'));
    c.write(b"NOOP\r\n").await;
    let ended = c.until("i1").await;
    let after = c.cmd("NOOP").await;

    assert!(ended.bad(), "{}", ended.tagged);
    assert!(after.ok());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_52_idle_ends_with_bye_at_the_idle_timeout(db: PgPool) {
    let w = world(db);
    let limits = Limits {
        idle_timeout: Duration::from_millis(400),
        ..fast_limits()
    };
    let server = start_with(&w, TlsMode::Implicit, limits).await;
    let (_, mut c) = session(&w, &server, "ann").await;

    c.write(b"i1 IDLE\r\n").await;
    assert!(c.line().await.starts_with('+'));

    let line = c.line().await;
    assert!(line.starts_with("* BYE"), "{line}");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_32_a_stalled_append_literal_is_dropped_at_the_read_timeout(db: PgPool) {
    let w = world(db);
    let limits = Limits {
        read_timeout: Duration::from_millis(500),
        ..fast_limits()
    };
    let server = start_with(&w, TlsMode::Implicit, limits).await;
    let (_, mut c) = session(&w, &server, "ann").await;

    c.write(b"a1 APPEND INBOX {100000}\r\n").await;
    assert!(c.line().await.starts_with('+'));
    c.write(&[b'x'; 1000]).await;

    let seen = drain_until_closed(&mut c).await;
    assert!(seen.contains("BYE"), "{seen}");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_32_literal_memory_is_budgeted_across_connections(db: PgPool) {
    let w = world(db);
    let limits = Limits {
        literal_memory_bytes: 64 * 1024,
        ..fast_limits()
    };
    let server = start_with(&w, TlsMode::Implicit, limits).await;
    let (_, mut first) = session(&w, &server, "ann").await;
    let id = user(&w, "bob").await;
    let secret = token(&w, id).await.1;
    let mut second = Client::login(&server, "bob", &secret).await;

    first.write(b"a1 APPEND INBOX {60000}\r\n").await;
    assert!(first.line().await.starts_with('+'));
    second.write(b"b1 APPEND INBOX {60000}\r\n").await;
    let refused = second.line().await;

    assert!(
        refused.starts_with("b1 NO") && refused.contains("LIMIT"),
        "{refused}"
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_60_server_text_never_carries_client_bytes_that_forge_responses(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;

    let reply = c.cmd("FROBNICATE\\r\\n* 99 EXISTS").await;
    let status = c.cmd("STATUS \"no\\\"such\" (MESSAGES)").await;

    assert!(reply.bad(), "{}", reply.tagged);
    assert!(!reply.text.contains("99 EXISTS\r\n") && !reply.tagged.contains('\n'));
    assert!(status.no(), "{}", status.tagged);
    assert!(!status.tagged.contains("no\\\"such"), "{}", status.tagged);
}
