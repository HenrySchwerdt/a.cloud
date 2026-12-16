use acloud_core::collections::{Kind, Role};
use axum::http::StatusCode;
use sqlx::PgPool;

use crate::caldav::{CAL, event, put};
use crate::common::Harness;

const BOB: &str = "/remote.php/dav/calendars/bob/";

#[sqlx::test(migrations = "../core/migrations")]
async fn a_shared_calendar_shows_up_for_the_sharee_with_the_right_privileges(pool: PgPool) {
    let harness = Harness::new(pool).await;
    let (bob, secret) = harness.second_user("bob").await;
    let collections = &harness.cloud.collections;
    put(
        &harness,
        &format!("{CAL}personal/open.ics"),
        &event("open", "20260310T090000Z", ""),
    )
    .await;
    put(
        &harness,
        &format!("{CAL}personal/hidden.ics"),
        &event("hidden", "20260311T090000Z", "CLASS:PRIVATE\r\n"),
    )
    .await;
    put(
        &harness,
        &format!("{CAL}personal/secret.ics"),
        &event("secret", "20260312T090000Z", "CLASS:CONFIDENTIAL\r\n"),
    )
    .await;
    collections
        .share_with_user(
            harness.user.id,
            Kind::Calendar,
            "personal",
            bob.id,
            Role::View,
        )
        .await
        .unwrap();
    let props = r#"<d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop><d:displayname/><oc:owner-principal/><oc:read-only/><d:current-user-privilege-set/></d:prop></d:propfind>"#;
    let home = harness
        .send_as(
            "bob",
            &secret,
            "PROPFIND",
            BOB,
            &[("depth", "1"), ("content-type", "application/xml")],
            props,
        )
        .await;
    let xml = home.text();
    assert!(
        xml.contains("/remote.php/dav/calendars/bob/personal_shared_by_alice/"),
        "{xml}"
    );
    assert!(
        xml.contains("<d:displayname>Personal (alice display)</d:displayname>")
            && xml.contains("<oc:read-only>1</oc:read-only>"),
        "{xml}"
    );
    assert!(xml.contains(
        "<oc:owner-principal>/remote.php/dav/principals/users/alice/</oc:owner-principal>"
    ));
    let shared = format!("{BOB}personal_shared_by_alice/");
    let listing = harness
        .send_as(
            "bob",
            &secret,
            "PROPFIND",
            &shared,
            &[("depth", "1"), ("content-type", "application/xml")],
            "",
        )
        .await
        .text();
    assert!(
        listing.contains("open.ics")
            && listing.contains("secret.ics")
            && !listing.contains("hidden.ics"),
        "private events do not exist for the sharee: {listing}"
    );
    assert_eq!(
        harness
            .send_as(
                "bob",
                &secret,
                "GET",
                &format!("{shared}hidden.ics"),
                &[],
                ""
            )
            .await
            .status,
        StatusCode::NOT_FOUND
    );
    let masked = harness
        .send_as(
            "bob",
            &secret,
            "GET",
            &format!("{shared}secret.ics"),
            &[],
            "",
        )
        .await
        .text();
    assert!(
        masked.contains("SUMMARY:Busy") && !masked.contains("Event secret"),
        "{masked}"
    );
    let denied = harness
        .send_as(
            "bob",
            &secret,
            "PUT",
            &format!("{shared}new.ics"),
            &[("content-type", "text/calendar")],
            event("new", "20260401T090000Z", ""),
        )
        .await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);
    assert_eq!(
        harness
            .send_as(
                "bob",
                &secret,
                "DELETE",
                &format!("{shared}open.ics"),
                &[],
                ""
            )
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    let query = r#"<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"/></c:comp-filter></c:filter></c:calendar-query>"#;
    let found = harness
        .send_as(
            "bob",
            &secret,
            "REPORT",
            &shared,
            &[("depth", "1"), ("content-type", "application/xml")],
            query,
        )
        .await
        .text();
    assert!(
        found.contains("Event open")
            && found.contains("SUMMARY:Busy")
            && !found.contains("Event hidden"),
        "{found}"
    );
    let foreign = harness
        .send_as(
            "bob",
            &secret,
            "PROPFIND",
            &format!("{BOB}personal_shared_by_mallory/"),
            &[("depth", "0")],
            "",
        )
        .await;
    assert_eq!(foreign.status, StatusCode::NOT_FOUND);

    collections
        .share_with_user(
            harness.user.id,
            Kind::Calendar,
            "personal",
            bob.id,
            Role::Edit,
        )
        .await
        .unwrap();
    let created = harness
        .send_as(
            "bob",
            &secret,
            "PUT",
            &format!("{shared}new.ics"),
            &[("content-type", "text/calendar")],
            event("new", "20260401T090000Z", ""),
        )
        .await;
    assert_eq!(created.status, StatusCode::CREATED);
    assert_eq!(
        harness
            .send("GET", &format!("{CAL}personal/new.ics"), &[], "")
            .await
            .status,
        StatusCode::OK,
        "it lives in the owner's calendar"
    );
    let left = harness
        .send_as("bob", &secret, "DELETE", &shared, &[], "")
        .await;
    assert_eq!(left.status, StatusCode::NO_CONTENT);
    assert_eq!(
        harness
            .send_as("bob", &secret, "GET", &format!("{shared}open.ics"), &[], "")
            .await
            .status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        harness
            .send("GET", &format!("{CAL}personal/open.ics"), &[], "")
            .await
            .status,
        StatusCode::OK,
        "the owner keeps everything"
    );
}
