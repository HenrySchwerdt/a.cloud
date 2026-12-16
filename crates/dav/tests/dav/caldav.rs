use axum::http::StatusCode;
use sqlx::PgPool;

use crate::common::{Harness, count};

pub(crate) const CAL: &str = "/remote.php/dav/calendars/alice/";
pub(crate) const BOOK: &str = "/remote.php/dav/addressbooks/users/alice/";

pub(crate) fn event(uid: &str, start: &str, extra: &str) -> String {
    format!(
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//test//EN\r\nBEGIN:VEVENT\r\nUID:{uid}\r\nDTSTAMP:20260101T000000Z\r\nDTSTART:{start}\r\nDTEND:{start}\r\nSUMMARY:Event {uid}\r\n{extra}END:VEVENT\r\nEND:VCALENDAR\r\n"
    )
}

pub(crate) fn card(uid: &str, name: &str, mail: &str) -> String {
    format!("BEGIN:VCARD\r\nVERSION:3.0\r\nUID:{uid}\r\nFN:{name}\r\nEMAIL:{mail}\r\nEND:VCARD\r\n")
}

pub(crate) async fn put(harness: &Harness, path: &str, body: &str) -> crate::common::Reply {
    harness
        .send(
            "PUT",
            path,
            &[("content-type", "text/calendar")],
            body.to_owned(),
        )
        .await
}

#[sqlx::test(migrations = "../core/migrations")]
async fn well_known_urls_redirect_to_the_dav_root(pool: PgPool) {
    let harness = Harness::new(pool).await;
    for name in ["caldav", "carddav"] {
        let reply = harness
            .send_with(None, "PROPFIND", &format!("/.well-known/{name}"), &[], "")
            .await;
        assert_eq!(reply.status, StatusCode::MOVED_PERMANENTLY);
        assert_eq!(reply.header("location"), "/remote.php/dav/");
    }
}

#[sqlx::test(migrations = "../core/migrations")]
async fn a_client_can_discover_homes_and_the_default_collections(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let principal = harness
        .propfind("/remote.php/dav/principals/users/alice/", "0", "")
        .await;
    let query = r#"<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:card="urn:ietf:params:xml:ns:carddav"><d:prop><c:calendar-home-set/><card:addressbook-home-set/><c:calendar-user-address-set/></d:prop></d:propfind>"#;
    let reply = harness
        .propfind("/remote.php/dav/principals/users/alice/", "0", query)
        .await;
    let xml = reply.text();
    assert_eq!(principal.status, StatusCode::MULTI_STATUS);
    assert!(
        xml.contains("<cal:calendar-home-set><d:href>/remote.php/dav/calendars/alice/</d:href>"),
        "{xml}"
    );
    assert!(xml.contains(
        "<card:addressbook-home-set><d:href>/remote.php/dav/addressbooks/users/alice/</d:href>"
    ));
    let props = r#"<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/" xmlns:i="http://apple.com/ns/ical/"><d:prop><d:resourcetype/><d:displayname/><cs:getctag/><d:sync-token/><c:supported-calendar-component-set/><d:supported-report-set/><d:current-user-privilege-set/><d:owner/></d:prop></d:propfind>"#;
    let home = harness.propfind(CAL, "1", props).await.text();
    assert_eq!(
        count(&home, "<d:response>"),
        4,
        "the home, the default calendar, the inbox and the outbox: {home}"
    );
    assert!(home.contains("<d:href>/remote.php/dav/calendars/alice/personal/</d:href>"));
    assert!(home.contains("<d:resourcetype><d:collection/><cal:calendar/></d:resourcetype>"));
    assert!(home.contains("<d:displayname>Personal</d:displayname>"));
    assert!(home.contains("<cs:getctag>http://sabre.io/ns/sync/0</cs:getctag>"));
    assert!(home.contains("<cal:comp name=\"VEVENT\"/>") && home.contains("cal:calendar-query"));
    let books = harness.propfind(BOOK, "1", props).await.text();
    assert!(books.contains("<d:href>/remote.php/dav/addressbooks/users/alice/contacts/</d:href>"));
    assert!(books.contains("<card:addressbook/>") && books.contains("card:addressbook-query"));
}

#[sqlx::test(migrations = "../core/migrations")]
async fn objects_are_stored_served_listed_and_guarded_by_etags(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let path = format!("{CAL}personal/one.ics");
    let data = event("one", "20260310T090000Z", "");
    let created = put(&harness, &path, &data).await;
    assert_eq!(created.status, StatusCode::CREATED, "{}", created.text());
    let etag = created.header("etag").to_owned();
    assert!(etag.starts_with('"'));
    let served = harness.send("GET", &path, &[], "").await;
    assert_eq!(served.text(), data);
    assert_eq!(
        served.header("content-type"),
        "text/calendar; charset=utf-8; component=vevent"
    );
    assert_eq!(served.header("etag"), etag);
    let stale = harness
        .send("PUT", &path, &[("if-match", "\"stale\"")], data.clone())
        .await;
    assert_eq!(stale.status, StatusCode::PRECONDITION_FAILED);
    let fresh = harness
        .send("PUT", &path, &[("if-none-match", "*")], data.clone())
        .await;
    assert_eq!(fresh.status, StatusCode::PRECONDITION_FAILED);
    let newer = event("one", "20260311T090000Z", "");
    let updated = harness
        .send("PUT", &path, &[("if-match", &etag)], newer)
        .await;
    assert_eq!(updated.status, StatusCode::NO_CONTENT);
    assert_ne!(updated.header("etag"), etag);
    let listing = harness
        .propfind(&format!("{CAL}personal/"), "1", "")
        .await
        .text();
    assert_eq!(count(&listing, "<d:response>"), 2);
    assert!(listing.contains("<d:href>/remote.php/dav/calendars/alice/personal/one.ics</d:href>"));
    assert!(listing.contains(&format!(
        "<d:getetag>{}</d:getetag>",
        updated.header("etag")
    )));
    let gone = harness
        .send("DELETE", &path, &[("if-match", "\"stale\"")], "")
        .await;
    assert_eq!(gone.status, StatusCode::PRECONDITION_FAILED);
    let removed = harness
        .send("DELETE", &path, &[("if-match", updated.header("etag"))], "")
        .await;
    assert_eq!(removed.status, StatusCode::NO_CONTENT);
    assert_eq!(
        harness.send("GET", &path, &[], "").await.status,
        StatusCode::NOT_FOUND
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn bad_objects_and_clashing_uids_are_refused(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let base = format!("{CAL}personal/");
    let data = event("same", "20260310T090000Z", "");
    assert_eq!(
        put(&harness, &format!("{base}a.ics"), &data).await.status,
        StatusCode::CREATED
    );
    let clash = put(&harness, &format!("{base}b.ics"), &data).await;
    assert_eq!(clash.status, StatusCode::CONFLICT);
    assert!(clash.text().contains("no-uid-conflict"));
    assert_eq!(
        put(&harness, &format!("{base}c.ics"), "not a calendar")
            .await
            .status,
        StatusCode::BAD_REQUEST
    );
    let books = format!("{BOOK}contacts/x.vcf");
    assert_eq!(
        put(&harness, &books, &data).await.status,
        StatusCode::BAD_REQUEST,
        "an event does not belong in an address book"
    );
    let huge = event(
        "huge",
        "20260310T090000Z",
        &"X-FILL:aaaaaaaaaaaaaaaaaaaa\r\n".repeat(60_000),
    );
    assert_eq!(
        put(&harness, &format!("{base}huge.ics"), &huge)
            .await
            .status,
        StatusCode::PAYLOAD_TOO_LARGE
    );
    assert_eq!(
        put(&harness, &format!("{CAL}nowhere/x.ics"), &data)
            .await
            .status,
        StatusCode::NOT_FOUND
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn calendars_can_be_created_changed_and_removed(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let mk = r#"<c:mkcalendar xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:d="DAV:" xmlns:i="http://apple.com/ns/ical/"><d:set><d:prop><d:displayname>Team</d:displayname><i:calendar-color>#336699</i:calendar-color><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>"#;
    let created = harness
        .send("MKCALENDAR", &format!("{CAL}team/"), &[], mk)
        .await;
    assert_eq!(created.status, StatusCode::CREATED, "{}", created.text());
    let again = harness
        .send("MKCALENDAR", &format!("{CAL}team/"), &[], mk)
        .await;
    assert_eq!(again.status, StatusCode::METHOD_NOT_ALLOWED);
    let props = r#"<d:propfind xmlns:d="DAV:" xmlns:i="http://apple.com/ns/ical/"><d:prop><d:displayname/><i:calendar-color/></d:prop></d:propfind>"#;
    let listed = harness
        .propfind(&format!("{CAL}team/"), "0", props)
        .await
        .text();
    assert!(listed.contains("<d:displayname>Team</d:displayname>") && listed.contains("#336699"));
    let patch = r#"<d:propertyupdate xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:set><d:prop><d:displayname>Crew</d:displayname><c:calendar-description>All hands</c:calendar-description></d:prop></d:set></d:propertyupdate>"#;
    let changed = harness
        .send("PROPPATCH", &format!("{CAL}team/"), &[], patch)
        .await;
    assert!(changed.text().contains("200 OK"), "{}", changed.text());
    let after = harness
        .propfind(&format!("{CAL}team/"), "0", props)
        .await
        .text();
    assert!(after.contains("<d:displayname>Crew</d:displayname>"));
    let forbidden = patch.replace(
        "<c:calendar-description>All hands</c:calendar-description>",
        "<d:getetag>x</d:getetag>",
    );
    let refused = harness
        .send("PROPPATCH", &format!("{CAL}team/"), &[], forbidden)
        .await;
    assert!(refused.text().contains("403 Forbidden") && refused.text().contains("424"));
    assert_eq!(
        harness
            .send("DELETE", &format!("{CAL}team/"), &[], "")
            .await
            .status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        harness
            .send("DELETE", &format!("{CAL}personal/"), &[], "")
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    let book = r#"<d:mkcol xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav"><d:set><d:prop><d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Work</d:displayname></d:prop></d:set></d:mkcol>"#;
    assert_eq!(
        harness
            .send("MKCOL", &format!("{BOOK}work/"), &[], book)
            .await
            .status,
        StatusCode::CREATED
    );
    assert_eq!(
        harness
            .send("MKCOL", &format!("{BOOK}plain/"), &[], "")
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        harness
            .send("MKCALENDAR", &format!("{BOOK}x/"), &[], "")
            .await
            .status,
        StatusCode::METHOD_NOT_ALLOWED
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn the_ctag_and_sync_token_move_with_every_change(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let ctag_query = r#"<d:propfind xmlns:d="DAV:" xmlns:cs="http://calendarserver.org/ns/"><d:prop><cs:getctag/></d:prop></d:propfind>"#;
    let mut seen = vec![
        harness
            .propfind(&format!("{CAL}personal/"), "0", ctag_query)
            .await
            .text(),
    ];
    for (index, name) in ["a", "b"].iter().enumerate() {
        put(
            &harness,
            &format!("{CAL}personal/{name}.ics"),
            &event(name, &format!("2026031{index}T090000Z"), ""),
        )
        .await;
        seen.push(
            harness
                .propfind(&format!("{CAL}personal/"), "0", ctag_query)
                .await
                .text(),
        );
    }
    harness
        .send("DELETE", &format!("{CAL}personal/a.ics"), &[], "")
        .await;
    seen.push(
        harness
            .propfind(&format!("{CAL}personal/"), "0", ctag_query)
            .await
            .text(),
    );
    for window in seen.windows(2) {
        assert_ne!(window[0], window[1]);
    }
    assert!(seen[3].contains("sync/3"));
}
