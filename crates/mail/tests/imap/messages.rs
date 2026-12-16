use std::time::{Duration, Instant};

use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

use crate::support::{fast_limits, session, start_with, world};

const MULTIPART: &str = "From: Ann <ann@sender.example>\r\nTo: Bob <bob@here.example>, carol@there.example\r\nCc: dave@x.example\r\nSubject: =?utf-8?q?h=C3=A9llo?=\r\nMessage-ID: <abc@test.example>\r\nIn-Reply-To: <prev@test.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"b1\"\r\n\r\npreamble\r\n--b1\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: 7bit\r\n\r\nhello\r\nworld\r\n--b1\r\nContent-Type: message/rfc822\r\n\r\nFrom: Nested <n@y.example>\r\nSubject: inner\r\nContent-Type: multipart/alternative; boundary=\"b2\"\r\n\r\n--b2\r\nContent-Type: text/plain\r\n\r\ninner text\r\n--b2\r\nContent-Type: text/html\r\n\r\n<b>inner</b>\r\n--b2--\r\n\r\n--b1\r\nContent-Type: application/pdf; name=\"a.pdf\"\r\nContent-Disposition: attachment; filename=\"a.pdf\"\r\nContent-Transfer-Encoding: base64\r\n\r\nSGVsbG8=\r\n--b1--\r\n";

async fn prepared(
    w: &crate::support::World,
    body: &str,
) -> (crate::support::Server, crate::support::Client) {
    let server = start_with(w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(w, &server, "ann").await;
    assert!(c.append_raw("INBOX", "", body).await.ok());
    assert!(c.select("INBOX").await.ok());
    (server, c)
}

#[sqlx::test(migrations = "../core/migrations")]
async fn fetch_returns_flags_uid_size_internaldate_and_the_exact_stored_bytes(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, MULTIPART).await;

    let fetch = c
        .cmd("FETCH 1 (UID FLAGS RFC822.SIZE INTERNALDATE BODY.PEEK[])")
        .await;

    assert!(
        fetch.has("* 1 FETCH (UID 1 FLAGS () RFC822.SIZE "),
        "{}",
        fetch.text
    );
    assert!(fetch.has("INTERNALDATE \""), "{}", fetch.text);
    assert!(
        fetch.has(&format!(
            "BODY[] {{{}}}\r\n{MULTIPART}\r\n",
            MULTIPART.len() + 2
        )) || fetch.has(MULTIPART),
        "{}",
        fetch.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn fetch_envelope_has_decoded_structure_and_defaults(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, MULTIPART).await;

    let fetch = c.cmd("FETCH 1 ENVELOPE").await;

    assert!(fetch.has("ENVELOPE (\"Mon, 14 Dec 2026 10:00:00 +0000\" \"=?utf-8?q?h=C3=A9llo?=\" ((\"Ann\" NIL \"ann\" \"sender.example\"))"), "{}", fetch.text);
    assert!(
        fetch.has("((\"Bob\" NIL \"bob\" \"here.example\")(NIL NIL \"carol\" \"there.example\"))"),
        "{}",
        fetch.text
    );
    assert!(
        fetch.has("\"<prev@test.example>\" \"<abc@test.example>\")"),
        "{}",
        fetch.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_19c_envelope_of_a_message_without_from_is_still_an_envelope_and_8bit_is_encoded(
    db: PgPool,
) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, "Subject: nur ü\r\nTo: x@y.example\r\n\r\nbody").await;

    let fetch = c.cmd("FETCH 1 (ENVELOPE BODYSTRUCTURE)").await;

    assert!(fetch.has("ENVELOPE (NIL \"=?utf-8?B?"), "{}", fetch.text);
    assert!(
        fetch.has("NIL NIL NIL NIL") || fetch.has("NIL NIL NIL ((NIL NIL \"x\" \"y.example\"))"),
        "{}",
        fetch.text
    );
    assert!(fetch.text.is_ascii(), "{}", fetch.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn bodystructure_lists_parts_nested_messages_and_attachment_details(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, MULTIPART).await;

    let fetch = c.cmd("FETCH 1 BODYSTRUCTURE").await;
    let basic = c.cmd("FETCH 1 BODY").await;

    assert!(
        fetch.has(
            "(\"text\" \"plain\" (\"charset\" \"utf-8\") NIL NIL \"7bit\" 12 1 NIL NIL NIL NIL)"
        ),
        "{}",
        fetch.text
    );
    assert!(fetch.has("(\"message\" \"rfc822\" NIL NIL NIL \"7bit\" 199 (NIL \"inner\" ((\"Nested\" NIL \"n\" \"y.example\"))"), "{}", fetch.text);
    assert!(
        fetch.has("(\"alternative\"") || fetch.has("\"alternative\""),
        "{}",
        fetch.text
    );
    assert!(fetch.has("(\"application\" \"pdf\" (\"name\" \"a.pdf\") NIL NIL \"base64\" 8 NIL (\"attachment\" (\"filename\" \"a.pdf\")) NIL NIL)"), "{}", fetch.text);
    assert!(
        fetch.has("\"mixed\" (\"boundary\" \"b1\")"),
        "{}",
        fetch.text
    );
    assert!(
        basic.has("BODY ((") && !basic.has("\"attachment\""),
        "{}",
        basic.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn sections_headers_fields_text_parts_and_partials(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, MULTIPART).await;

    let header = c.cmd("FETCH 1 BODY.PEEK[HEADER]").await;
    let fields = c.cmd("FETCH 1 BODY.PEEK[HEADER.FIELDS (Subject To)]").await;
    let not = c.cmd("FETCH 1 BODY.PEEK[HEADER.FIELDS.NOT (From To Cc Subject Message-ID In-Reply-To Date MIME-Version)]").await;
    let part = c.cmd("FETCH 1 BODY.PEEK[1]").await;
    let nested_header = c.cmd("FETCH 1 BODY.PEEK[2.HEADER]").await;
    let nested_text = c.cmd("FETCH 1 BODY.PEEK[2.1]").await;
    let nested_html = c.cmd("FETCH 1 BODY.PEEK[2.2]").await;
    let attachment = c.cmd("FETCH 1 BODY.PEEK[3]").await;
    let mime = c.cmd("FETCH 1 BODY.PEEK[3.MIME]").await;
    let partial = c.cmd("FETCH 1 BODY.PEEK[1]<2.3>").await;
    let beyond = c.cmd("FETCH 1 BODY.PEEK[1]<500.3>").await;
    let rfc822 = c.cmd("FETCH 1 (RFC822.HEADER RFC822.TEXT)").await;
    let missing = c.cmd("FETCH 1 BODY.PEEK[9]").await;

    assert!(
        header.has("From: Ann") && header.has("boundary=\"b1\"\r\n\r\n"),
        "{}",
        header.text
    );
    assert!(fields.has("BODY[HEADER.FIELDS (Subject To)] {") && fields.has("To: Bob <bob@here.example>, carol@there.example\r\nSubject: =?utf-8?q?h=C3=A9llo?=\r\n\r\n") && !fields.has("From:"), "{}", fields.text);
    assert!(!not.has("From:") && !not.has("Subject:"), "{}", not.text);
    assert!(part.has("BODY[1] {12}\r\nhello\r\nworld"), "{}", part.text);
    assert!(
        nested_header.has("From: Nested") && nested_header.has("Subject: inner"),
        "{}",
        nested_header.text
    );
    assert!(
        nested_text.has("BODY[2.1] {10}\r\ninner text"),
        "{}",
        nested_text.text
    );
    assert!(nested_html.has("<b>inner</b>"), "{}", nested_html.text);
    assert!(attachment.has("SGVsbG8="), "{}", attachment.text);
    assert!(mime.has("Content-Disposition: attachment"), "{}", mime.text);
    assert!(partial.has("BODY[1]<2> {3}\r\nllo"), "{}", partial.text);
    assert!(beyond.has("BODY[1]<500> {0}\r\n"), "{}", beyond.text);
    assert!(
        rfc822.has("RFC822.HEADER {") && rfc822.has("RFC822.TEXT {"),
        "{}",
        rfc822.text
    );
    assert!(
        missing.ok() && missing.has("BODY[9] NIL"),
        "{}",
        missing.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn binary_fetch_decodes_the_transfer_encoding_and_reports_its_size(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, MULTIPART).await;

    let binary = c.cmd("FETCH 1 (BINARY.PEEK[3] BINARY.SIZE[3])").await;

    assert!(binary.has("BINARY[3] {5}\r\nHello"), "{}", binary.text);
    assert!(binary.has("BINARY.SIZE[3] 5"), "{}", binary.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn fetching_a_body_without_peek_sets_seen_and_reports_the_flags(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, MULTIPART).await;

    let peek = c.cmd("FETCH 1 BODY.PEEK[1]").await;
    let read = c.cmd("FETCH 1 BODY[1]").await;
    let again = c.cmd("FETCH 1 FLAGS").await;

    assert!(!peek.has("\\Seen"), "{}", peek.text);
    assert!(
        read.has("FLAGS (\\Seen)") && read.has("BODY[1] {"),
        "{}",
        read.text
    );
    assert!(again.has("FLAGS (\\Seen)"), "{}", again.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn examine_is_read_only_and_does_not_set_seen(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = prepared(&w, MULTIPART).await;
    assert!(c.cmd("EXAMINE INBOX").await.has("[READ-ONLY]"));

    let read = c.cmd("FETCH 1 BODY[1]").await;
    let store = c.cmd("STORE 1 +FLAGS (\\Seen)").await;
    let expunge = c.cmd("EXPUNGE").await;

    assert!(!read.has("\\Seen"), "{}", read.text);
    assert!(
        store.no() && store.tagged.contains("READ-ONLY"),
        "{}",
        store.tagged
    );
    assert!(expunge.no());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_55_append_converts_bare_lf_flags_and_internal_date_are_kept(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;

    let appended = c
        .append_raw(
            "INBOX",
            "(\\Seen $Forwarded) \"17-Jul-2026 02:44:25 -0700\"",
            "Subject: lf only\nFrom: a@b.example\n\nline one\nline two",
        )
        .await;
    assert!(c.select("INBOX").await.ok());
    let fetch = c.cmd("FETCH 1 (FLAGS INTERNALDATE BODY.PEEK[])").await;
    let missing = c.append_raw("Nowhere", "", "Subject: x\r\n\r\ny").await;
    let bad_date = c
        .append_raw(
            "INBOX",
            "\"31-Feb-2026 00:00:00 +0000\"",
            "Subject: x\r\n\r\ny",
        )
        .await;

    assert!(
        appended.ok() && appended.tagged.contains("[APPENDUID "),
        "{}",
        appended.tagged
    );
    assert!(
        fetch.has("FLAGS (\\Seen $forwarded)") || fetch.has("FLAGS (\\Seen $Forwarded)"),
        "{}",
        fetch.text
    );
    assert!(
        fetch.has("INTERNALDATE \"17-Jul-2026 09:44:25 +0000\""),
        "{}",
        fetch.text
    );
    assert!(
        fetch.has("Subject: lf only\r\nFrom: a@b.example\r\n\r\nline one\r\nline two"),
        "{}",
        fetch.text
    );
    assert!(!fetch.text.replace("\r\n", "").contains('\n'));
    assert!(
        missing.no() && missing.tagged.contains("TRYCREATE"),
        "{}",
        missing.tagged
    );
    assert!(bad_date.bad(), "{}", bad_date.tagged);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_55_append_of_too_large_a_message_is_refused_before_the_literal(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    let limit = c.cmd("CAPABILITY").await.text;
    let advertised: usize = limit
        .split("APPENDLIMIT=")
        .nth(1)
        .unwrap()
        .split_whitespace()
        .next()
        .unwrap()
        .parse()
        .unwrap();

    c.write(format!("a1 APPEND INBOX {{{}}}\r\n", advertised + 1).as_bytes())
        .await;
    let line = c.line().await;

    assert!(
        line.starts_with("a1 NO") && line.contains("TOOBIG"),
        "{line}"
    );
    assert_eq!(
        advertised,
        usize::try_from(acloud_core::mail::MAX_MESSAGE_BYTES).unwrap()
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_02_im_58_hostile_mime_never_hangs_and_stays_syntactically_valid(db: PgPool) {
    let w = world(db);
    let server = start_with(&w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(&w, &server, "ann").await;
    let mut corpus: Vec<(String, String)> = Vec::new();
    corpus.push(("cycle".into(), "Content-Type: multipart/mixed; boundary=\"x\"\r\n\r\n--x\r\nContent-Type: message/rfc822\r\n\r\nContent-Type: multipart/mixed; boundary=\"x\"\r\n\r\n--x\r\nContent-Type: message/rfc822\r\n\r\nContent-Type: multipart/mixed; boundary=\"x\"\r\n\r\n--x--\r\n".into()));
    let mut nested = String::new();
    for depth in 0..200 {
        nested.push_str(&format!(
            "Content-Type: multipart/mixed; boundary=\"b{depth}\"\r\n\r\n--b{depth}\r\n"
        ));
    }
    corpus.push(("depth200".into(), nested));
    let mut messages = String::new();
    for _ in 0..200 {
        messages.push_str("Content-Type: message/rfc822\r\n\r\n");
    }
    corpus.push(("rfc822-200".into(), messages));
    let parts: String = (0..5000)
        .map(|n| format!("--p\r\nContent-Type: text/plain\r\n\r\npart {n}\r\n"))
        .collect();
    corpus.push((
        "parts".into(),
        format!("Content-Type: multipart/mixed; boundary=\"p\"\r\n\r\n{parts}--p--\r\n"),
    ));
    corpus.push((
        "long-boundary".into(),
        format!(
            "Content-Type: multipart/mixed; boundary=\"{}\"\r\n\r\n--x\r\n",
            "-".repeat(70_000)
        ),
    ));
    corpus.push((
        "params".into(),
        format!("Content-Type: text/plain{}\r\n\r\nx", "; a=b".repeat(5000)),
    ));
    corpus.push((
        "header-line".into(),
        format!("Subject: {}\r\n\r\nx", "s".repeat(1_000_000)),
    ));
    corpus.push((
        "headers".into(),
        format!("{}\r\nx", "X-A: b\r\n".repeat(50_000)),
    ));
    corpus.push(("truncated".into(), "Content-Type: multipart/mixed; boundary=\"t\"\r\n\r\n--t\r\nContent-Type: text/plain\r\n\r\nno end".into()));
    corpus.push((
        "base64".into(),
        format!(
            "Content-Type: application/octet-stream\r\nContent-Transfer-Encoding: base64\r\n\r\n{}",
            "=".repeat(2_000_000)
        ),
    ));

    for (name, body) in &corpus {
        assert!(c.append_raw("INBOX", "", body).await.ok(), "{name}");
    }
    assert!(c.select("INBOX").await.ok());
    for number in 1..=corpus.len() {
        let started = Instant::now();
        let fetch = c
            .cmd(&format!(
                "FETCH {number} (BODYSTRUCTURE ENVELOPE BODY.PEEK[1.1.1] BODY.PEEK[TEXT]<0.100>)"
            ))
            .await;
        assert!(fetch.ok(), "{}: {}", corpus[number - 1].0, fetch.tagged);
        assert!(
            started.elapsed() < Duration::from_secs(5),
            "{} took {:?}",
            corpus[number - 1].0,
            started.elapsed()
        );
        assert!(
            fetch.has("BODYSTRUCTURE ("),
            "{}: {}",
            corpus[number - 1].0,
            &fetch.text[..fetch.text.len().min(300)]
        );
    }
}
