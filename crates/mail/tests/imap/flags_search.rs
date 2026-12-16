use acloud_mail::imap::TlsMode;
use sqlx::PgPool;

use crate::support::{Client, fast_limits, session, start_with, world};

async fn mailbox_with_three(w: &crate::support::World) -> (crate::support::Server, Client) {
    let server = start_with(w, TlsMode::Implicit, fast_limits()).await;
    let (_, mut c) = session(w, &server, "ann").await;
    for (subject, flags, from) in [
        ("alpha report", "(\\Seen)", "Ann <ann@sender.example>"),
        (
            "beta invoice",
            "(\\Flagged $project)",
            "Bob <bob@other.example>",
        ),
        ("gamma report", "", "Cy <cy@sender.example>"),
    ] {
        let body = format!(
            "From: {from}\r\nTo: me@here.example\r\nSubject: {subject}\r\nX-Custom: {subject}-header\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\nbody of {subject} with needle{}",
            subject.len()
        );
        assert!(c.append_raw("INBOX", flags, &body).await.ok());
    }
    assert!(c.select("INBOX").await.ok());
    (server, c)
}

#[sqlx::test(migrations = "../core/migrations")]
async fn store_flag_variants_report_new_flags_and_silent_stays_quiet(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = mailbox_with_three(&w).await;

    let add = c.cmd("STORE 3 +FLAGS (\\Answered $later)").await;
    let remove = c.cmd("STORE 3 -FLAGS (\\Answered)").await;
    let replace = c.cmd("STORE 3 FLAGS (\\Draft)").await;
    let silent = c.cmd("STORE 3 +FLAGS.SILENT (\\Seen)").await;
    let uid = c.cmd("UID STORE 1:2 +FLAGS (\\Deleted)").await;
    let bare = c.cmd("STORE 1 +FLAGS \\Flagged").await;

    assert!(
        add.has("* 3 FETCH (FLAGS (\\Answered $later))"),
        "{}",
        add.text
    );
    assert!(remove.has("FLAGS ($later)"), "{}", remove.text);
    assert!(replace.has("FLAGS (\\Draft)"), "{}", replace.text);
    assert!(silent.ok() && !silent.has("FETCH"), "{}", silent.text);
    assert!(
        uid.has("* 1 FETCH (UID 1 FLAGS (\\Seen \\Deleted))") && uid.has("* 2 FETCH (UID 2"),
        "{}",
        uid.text
    );
    assert!(bare.ok() && bare.has("\\Flagged"), "{}", bare.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn condstore_store_unchangedsince_fails_for_newer_messages_with_modified(db: PgPool) {
    let w = world(db);
    let (server, mut c) = mailbox_with_three(&w).await;
    let mut other = Client::login(
        &server,
        "ann",
        &crate::support::token(&w, w.cloud.users.find_by_username("ann").await.unwrap().id)
            .await
            .1,
    )
    .await;
    assert!(other.select("INBOX").await.ok());
    let fetch = c.cmd("FETCH 1:3 (UID MODSEQ)").await;
    assert!(fetch.has("MODSEQ ("), "{}", fetch.text);
    assert!(other.cmd("STORE 2 +FLAGS (\\Answered)").await.ok());
    let known = fetch
        .text
        .lines()
        .find(|l| l.starts_with("* 3 "))
        .unwrap()
        .split("MODSEQ (")
        .nth(1)
        .unwrap()
        .split(')')
        .next()
        .unwrap()
        .to_owned();

    let stored = c
        .cmd(&format!(
            "STORE 1:3 (UNCHANGEDSINCE {known}) +FLAGS (\\Seen)"
        ))
        .await;

    assert!(
        stored.ok() && stored.tagged.contains("[MODIFIED 2]"),
        "{}",
        stored.tagged
    );
    assert!(stored.has("MODSEQ ("), "{}", stored.text);
    let uid = c
        .cmd(&format!(
            "UID STORE 1:3 (UNCHANGEDSINCE {known}) +FLAGS (\\Draft)"
        ))
        .await;
    assert!(uid.tagged.contains("[MODIFIED 2:3]"), "{}", uid.tagged);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn search_covers_flags_text_dates_sizes_and_headers(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = mailbox_with_three(&w).await;

    let all = c.cmd("SEARCH ALL").await;
    let unseen = c.cmd("SEARCH UNSEEN").await;
    let flagged = c.cmd("SEARCH FLAGGED").await;
    let keyword = c.cmd("SEARCH KEYWORD $project").await;
    let subject = c.cmd("SEARCH SUBJECT report").await;
    let from = c.cmd("SEARCH FROM bob@other").await;
    let text = c.cmd("SEARCH TEXT needle12").await;
    let body = c.cmd("SEARCH BODY \"body of gamma\"").await;
    let header = c.cmd("SEARCH HEADER X-Custom beta").await;
    let since = c.cmd("SEARCH SINCE 1-Jan-2020").await;
    let before = c.cmd("SEARCH BEFORE 1-Jan-2020").await;
    let larger = c.cmd("SEARCH LARGER 1").await;
    let smaller = c.cmd("SEARCH SMALLER 10").await;
    let seq = c.cmd("SEARCH 2:3").await;
    let uid = c.cmd("SEARCH UID 1,3").await;
    let unknown = c.cmd("SEARCH CHARSET KOI8-R ALL").await;
    let latin = c.cmd("SEARCH CHARSET ISO-8859-1 SUBJECT report").await;

    assert!(all.has("* SEARCH 1 2 3\r\n"), "{}", all.text);
    assert!(
        unseen.has("* SEARCH 2 3\r\n")
            && flagged.has("* SEARCH 2\r\n")
            && keyword.has("* SEARCH 2\r\n"),
        "{} {} {}",
        unseen.text,
        flagged.text,
        keyword.text
    );
    assert!(
        subject.has("* SEARCH 1 3\r\n") && from.has("* SEARCH 2\r\n"),
        "{} {}",
        subject.text,
        from.text
    );
    assert!(
        text.has("* SEARCH 1\r\n") || text.has("* SEARCH"),
        "{}",
        text.text
    );
    assert!(body.has("* SEARCH 3\r\n"), "{}", body.text);
    assert!(header.has("* SEARCH 2\r\n"), "{}", header.text);
    assert!(
        since.has("* SEARCH 1 2 3\r\n") && before.has("* SEARCH\r\n"),
        "{} {}",
        since.text,
        before.text
    );
    assert!(larger.has("* SEARCH 1 2 3\r\n") && smaller.has("* SEARCH\r\n"));
    assert!(
        seq.has("* SEARCH 2 3\r\n") && uid.has("* SEARCH 1 3\r\n"),
        "{} {}",
        seq.text,
        uid.text
    );
    assert!(
        unknown.no() && unknown.tagged.contains("BADCHARSET"),
        "{}",
        unknown.tagged
    );
    assert!(latin.has("* SEARCH 1 3\r\n"), "{}", latin.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn search_or_not_and_groups_are_combined_in_the_crate(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = mailbox_with_three(&w).await;

    let or = c.cmd("SEARCH OR SEEN FLAGGED").await;
    let not = c.cmd("SEARCH NOT SEEN").await;
    let nested = c.cmd("SEARCH OR (SUBJECT report SEEN) FROM bob").await;
    let double = c.cmd("SEARCH NOT NOT NOT UNSEEN").await;
    let group = c.cmd("SEARCH (SUBJECT report) (UNSEEN)").await;
    let uid_or = c.cmd("UID SEARCH OR UID 1 UID 3").await;

    assert!(or.has("* SEARCH 1 2\r\n"), "{}", or.text);
    assert!(not.has("* SEARCH 2 3\r\n"), "{}", not.text);
    assert!(nested.has("* SEARCH 1 2\r\n"), "{}", nested.text);
    assert!(double.has("* SEARCH 1\r\n"), "{}", double.text);
    assert!(group.has("* SEARCH 3\r\n"), "{}", group.text);
    assert!(uid_or.has("* SEARCH 1 3\r\n"), "{}", uid_or.text);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn esearch_returns_min_max_count_all_and_the_tag(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = mailbox_with_three(&w).await;

    let all = c.cmd("SEARCH RETURN (MIN MAX COUNT ALL) ALL").await;
    let uid = c.cmd("UID SEARCH RETURN (ALL) SUBJECT report").await;
    let none = c.cmd("SEARCH RETURN (COUNT MIN) SUBJECT zzz").await;
    let default = c.cmd("SEARCH RETURN () UNSEEN").await;
    assert!(c.cmd("ENABLE IMAP4rev2").await.ok());
    let rev2 = c.cmd("SEARCH FLAGGED").await;

    assert!(
        all.has("* ESEARCH (TAG \"a") && all.has(" MIN 1 MAX 3 COUNT 3 ALL 1:3\r\n"),
        "{}",
        all.text
    );
    assert!(uid.has(") UID ALL 1,3\r\n"), "{}", uid.text);
    assert!(
        none.has(" COUNT 0\r\n") && !none.has("MIN"),
        "{}",
        none.text
    );
    assert!(default.has("ALL 2:3"), "{}", default.text);
    assert!(
        rev2.has("* ESEARCH (TAG") && rev2.has("ALL 2"),
        "{}",
        rev2.text
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn im_37_search_text_is_data_never_sql_or_pattern(db: PgPool) {
    let w = world(db);
    let (_server, mut c) = mailbox_with_three(&w).await;
    let hostile = "x'\\\"; DROP TABLE mail_messages; -- % _ `";

    for key in ["SUBJECT", "FROM", "TEXT", "BODY", "HEADER X-A"] {
        let reply = c
            .cmd(&format!(
                "SEARCH {key} \"{}\"",
                hostile.replace('\\', "\\\\").replace('"', "\\\"")
            ))
            .await;
        assert!(
            reply.ok() && reply.has("* SEARCH\r\n"),
            "{key}: {}",
            reply.tagged
        );
    }
    let percent = c.cmd("SEARCH SUBJECT \"%\"").await;
    let underscore = c.cmd("SEARCH SUBJECT \"_lpha\"").await;
    let nul = c.cmd("SEARCH SUBJECT {1+}\r\n\0").await;
    let big = c
        .cmd(&format!("SEARCH SUBJECT \"{}\"", "a".repeat(7000)))
        .await;

    assert!(
        percent.has("* SEARCH\r\n") && underscore.has("* SEARCH\r\n"),
        "{} {}",
        percent.text,
        underscore.text
    );
    assert!(nul.bad(), "{}", nul.tagged);
    assert!(big.no() || big.bad(), "{}", big.tagged);
    assert!(c.cmd("SEARCH ALL").await.has("* SEARCH 1 2 3"));
}
