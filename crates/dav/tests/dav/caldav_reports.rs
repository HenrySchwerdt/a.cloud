use axum::http::StatusCode;
use sqlx::PgPool;

use crate::caldav::{BOOK, CAL, card, event, put};
use crate::common::{Harness, between, count};

const QUERY: &str = r#"<c:calendar-query xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:d="DAV:"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="20260301T000000Z" end="20260401T000000Z"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>"#;

#[sqlx::test(migrations = "../core/migrations")]
async fn calendar_queries_find_events_in_a_range_including_recurrences(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let base = format!("{CAL}personal/");
    for (name, start, extra) in [
        ("inside", "20260310T090000Z", ""),
        ("outside", "20200310T090000Z", ""),
        ("weekly", "20260105T090000Z", "RRULE:FREQ=WEEKLY\r\n"),
        ("ended", "20260105T090000Z", "RRULE:FREQ=WEEKLY;COUNT=3\r\n"),
    ] {
        put(
            &harness,
            &format!("{base}{name}.ics"),
            &event(name, start, extra),
        )
        .await;
    }
    let reply = harness
        .send("REPORT", &base, &[("depth", "1")], QUERY)
        .await;
    assert_eq!(reply.status, StatusCode::MULTI_STATUS, "{}", reply.text());
    let xml = reply.text();
    assert!(xml.contains("inside.ics") && xml.contains("weekly.ics"));
    assert!(
        !xml.contains("outside.ics") && !xml.contains("ended.ics"),
        "{xml}"
    );
    assert!(
        xml.contains("<cal:calendar-data>BEGIN:VCALENDAR&#13;"),
        "{xml}"
    );
    let todo = QUERY.replace("VEVENT", "VTODO");
    assert_eq!(
        count(
            &harness.send("REPORT", &base, &[], todo).await.text(),
            "<d:response>"
        ),
        0
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn multiget_returns_what_exists_and_404_for_the_rest(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let base = format!("{CAL}personal/");
    put(
        &harness,
        &format!("{base}a.ics"),
        &event("a", "20260310T090000Z", ""),
    )
    .await;
    let body = format!(
        r#"<c:calendar-multiget xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:d="DAV:"><d:prop><d:getetag/><c:calendar-data/></d:prop><d:href>{base}a.ics</d:href><d:href>{base}missing.ics</d:href><d:href>/remote.php/dav/calendars/bob/personal/a.ics</d:href></c:calendar-multiget>"#
    );
    let xml = harness.send("REPORT", &base, &[], body).await.text();
    assert_eq!(count(&xml, "<d:response>"), 3);
    assert!(xml.contains("<cal:calendar-data>") && xml.contains("UID:a"));
    assert_eq!(count(&xml, "404 Not Found"), 2);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn sync_collection_reports_changes_and_deletions_since_a_token(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let base = format!("{CAL}personal/");
    let sync = |token: &str| {
        format!(
            r#"<d:sync-collection xmlns:d="DAV:"><d:sync-token>{token}</d:sync-token><d:sync-level>1</d:sync-level><d:prop><d:getetag/></d:prop></d:sync-collection>"#
        )
    };
    put(
        &harness,
        &format!("{base}a.ics"),
        &event("a", "20260310T090000Z", ""),
    )
    .await;
    put(
        &harness,
        &format!("{base}b.ics"),
        &event("b", "20260311T090000Z", ""),
    )
    .await;
    let first = harness.send("REPORT", &base, &[], sync("")).await.text();
    assert_eq!(count(&first, "<d:response>"), 2);
    let token = between(&first, "<d:sync-token>", "</d:sync-token>").to_owned();
    assert_eq!(token, "http://sabre.io/ns/sync/2");
    harness
        .send("DELETE", &format!("{base}a.ics"), &[], "")
        .await;
    put(
        &harness,
        &format!("{base}b.ics"),
        &event("b", "20260312T090000Z", ""),
    )
    .await;
    put(
        &harness,
        &format!("{base}c.ics"),
        &event("c", "20260313T090000Z", ""),
    )
    .await;
    let delta = harness
        .send("REPORT", &base, &[], sync(&token))
        .await
        .text();
    assert_eq!(count(&delta, "<d:response>"), 3, "{delta}");
    assert!(delta.contains("a.ics</d:href><d:status>HTTP/1.1 404 Not Found"));
    assert!(delta.contains("b.ics") && delta.contains("c.ics"));
    assert!(delta.contains("<d:sync-token>http://sabre.io/ns/sync/5</d:sync-token>"));
    let invalid = harness
        .send("REPORT", &base, &[], sync("http://other/9"))
        .await;
    assert_eq!(invalid.status, StatusCode::FORBIDDEN);
    assert!(invalid.text().contains("valid-sync-token"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn address_books_store_search_and_sync_cards(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let base = format!("{BOOK}contacts/");
    for (uid, name, mail) in [
        ("1", "Ada Lovelace", "ada@example.org"),
        ("2", "Grace Hopper", "grace@navy.example"),
    ] {
        let reply = harness
            .send(
                "PUT",
                &format!("{base}{uid}.vcf"),
                &[("content-type", "text/vcard")],
                card(uid, name, mail),
            )
            .await;
        assert_eq!(reply.status, StatusCode::CREATED, "{}", reply.text());
    }
    let served = harness.send("GET", &format!("{base}2.vcf"), &[], "").await;
    assert_eq!(served.header("content-type"), "text/vcard; charset=utf-8");
    let query = r#"<c:addressbook-query xmlns:c="urn:ietf:params:xml:ns:carddav" xmlns:d="DAV:"><d:prop><d:getetag/><c:address-data/></d:prop><c:filter><c:prop-filter name="EMAIL"><c:text-match match-type="contains">NAVY</c:text-match></c:prop-filter></c:filter></c:addressbook-query>"#;
    let found = harness.send("REPORT", &base, &[], query).await.text();
    assert_eq!(count(&found, "<d:response>"), 1);
    assert!(found.contains("2.vcf") && found.contains("<card:address-data>BEGIN:VCARD"));
    let multi = format!(
        r#"<c:addressbook-multiget xmlns:c="urn:ietf:params:xml:ns:carddav" xmlns:d="DAV:"><d:prop><d:getetag/></d:prop><d:href>{base}1.vcf</d:href></c:addressbook-multiget>"#
    );
    assert_eq!(
        count(
            &harness.send("REPORT", &base, &[], multi).await.text(),
            "<d:response>"
        ),
        1
    );
    let sync = r#"<d:sync-collection xmlns:d="DAV:"><d:sync-token/><d:sync-level>1</d:sync-level><d:prop><d:getetag/></d:prop></d:sync-collection>"#;
    assert_eq!(
        count(
            &harness.send("REPORT", &base, &[], sync).await.text(),
            "<d:response>"
        ),
        2
    );
    let invalid = harness
        .send(
            "PUT",
            &format!("{base}bad.vcf"),
            &[],
            "BEGIN:VCARD\r\nEND:VCARD\r\n",
        )
        .await;
    assert_eq!(invalid.status, StatusCode::BAD_REQUEST);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn other_users_cannot_reach_a_calendar_or_address_book(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let (_, secret) = harness.second_user("bob").await;
    let data = event("secret", "20260310T090000Z", "");
    put(&harness, &format!("{CAL}personal/s.ics"), &data).await;
    for path in [
        format!("{CAL}personal/s.ics"),
        format!("{CAL}personal/"),
        BOOK.to_owned(),
    ] {
        let reply = harness.send_as("bob", &secret, "GET", &path, &[], "").await;
        assert_eq!(reply.status, StatusCode::NOT_FOUND, "{path}");
    }
    let write = harness
        .send_as(
            "bob",
            &secret,
            "PUT",
            &format!("{CAL}personal/x.ics"),
            &[],
            data.clone(),
        )
        .await;
    assert_eq!(write.status, StatusCode::NOT_FOUND);
    let own = "/remote.php/dav/calendars/bob/personal/s.ics";
    assert_eq!(
        harness
            .send_as("bob", &secret, "GET", own, &[], "")
            .await
            .status,
        StatusCode::NOT_FOUND,
        "her own calendar is empty"
    );
    let mine = harness.send_as("bob", &secret, "PUT", own, &[], data).await;
    assert_eq!(mine.status, StatusCode::CREATED);
    assert!(
        harness
            .send("GET", &format!("{CAL}personal/s.ics"), &[], "")
            .await
            .text()
            .contains("UID:secret")
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn a_hostile_recurrence_rule_costs_little(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let base = format!("{CAL}personal/");
    let started = std::time::Instant::now();
    let hostile = event(
        "boom",
        "20260310T090000Z",
        "RRULE:FREQ=SECONDLY;COUNT=999999999\r\n",
    );
    assert_eq!(
        put(&harness, &format!("{base}boom.ics"), &hostile)
            .await
            .status,
        StatusCode::CREATED
    );
    for index in 0..20 {
        let data = event(
            &format!("e{index}"),
            "20260310T090000Z",
            "RRULE:FREQ=SECONDLY\r\n",
        );
        put(&harness, &format!("{base}e{index}.ics"), &data).await;
    }
    let reply = harness.send("REPORT", &base, &[], QUERY).await;
    assert_eq!(reply.status, StatusCode::MULTI_STATUS);
    assert!(
        started.elapsed() < std::time::Duration::from_secs(20),
        "{:?}",
        started.elapsed()
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn objects_can_be_copied_and_moved_between_the_calendars_of_one_person(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let mk = r#"<c:mkcalendar xmlns:c="urn:ietf:params:xml:ns:caldav"/>"#;
    harness
        .send("MKCALENDAR", &format!("{CAL}work/"), &[], mk)
        .await;
    let from = format!("{CAL}personal/a.ics");
    put(&harness, &from, &event("a", "20260310T090000Z", "")).await;
    let dest = |name: &str| format!("{CAL}work/{name}");
    let copy = harness
        .send("COPY", &from, &[("destination", &dest("a.ics"))], "")
        .await;
    assert_eq!(copy.status, StatusCode::CREATED, "{}", copy.text());
    assert!(copy.header("etag").starts_with('"'));
    assert_eq!(
        harness.send("GET", &from, &[], "").await.status,
        StatusCode::OK
    );
    let again = harness
        .send(
            "COPY",
            &from,
            &[("destination", &dest("a.ics")), ("overwrite", "F")],
            "",
        )
        .await;
    assert_eq!(again.status, StatusCode::PRECONDITION_FAILED);
    let replaced = harness
        .send("COPY", &from, &[("destination", &dest("a.ics"))], "")
        .await;
    assert_eq!(replaced.status, StatusCode::NO_CONTENT);
    let moved = harness
        .send(
            "MOVE",
            &dest("a.ics"),
            &[("destination", &dest("b.ics"))],
            "",
        )
        .await;
    assert_eq!(moved.status, StatusCode::CREATED);
    assert_eq!(
        harness.send("GET", &dest("a.ics"), &[], "").await.status,
        StatusCode::NOT_FOUND
    );
    assert!(
        harness
            .send("GET", &dest("b.ics"), &[], "")
            .await
            .text()
            .contains("UID:a")
    );
    let (_, secret) = harness.second_user("bob").await;
    let theft = harness
        .send_as(
            "bob",
            &secret,
            "COPY",
            &from,
            &[(
                "destination",
                "/remote.php/dav/calendars/bob/personal/a.ics",
            )],
            "",
        )
        .await;
    assert_eq!(theft.status, StatusCode::NOT_FOUND);
    let foreign = harness
        .send(
            "COPY",
            &from,
            &[(
                "destination",
                "/remote.php/dav/calendars/bob/personal/a.ics",
            )],
            "",
        )
        .await;
    assert_eq!(foreign.status, StatusCode::FORBIDDEN);
    let to_books = harness
        .send(
            "COPY",
            &from,
            &[("destination", &format!("{BOOK}contacts/a.vcf"))],
            "",
        )
        .await;
    assert_eq!(to_books.status, StatusCode::FORBIDDEN);
}
