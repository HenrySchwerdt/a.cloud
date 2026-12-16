use acloud_core::Error;
use acloud_core::collections::{Kind, ical};
use acloud_core::files::Condition;
use sqlx::PgPool;

use crate::collections::{card, event};
use crate::common::{user, world};

#[sqlx::test]
async fn sync_tokens_report_changes_and_deletions(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    api.list(alice, Kind::Calendar).await.unwrap();
    let start = api
        .changes_since(alice, Kind::Calendar, "personal", 0)
        .await
        .unwrap();
    assert_eq!((start.token, start.changed.len()), (0, 0));
    for (name, day) in [("a", "10"), ("b", "11")] {
        let data = event(name, &format!("202603{day}T090000Z"), "");
        api.put(
            alice,
            Kind::Calendar,
            "personal",
            &format!("{name}.ics"),
            &data,
            Condition::None,
        )
        .await
        .unwrap();
    }
    let all = api
        .changes_since(alice, Kind::Calendar, "personal", 0)
        .await
        .unwrap();
    assert_eq!((all.token, all.changed.len()), (2, 2));
    api.remove(alice, Kind::Calendar, "personal", "a.ics", None)
        .await
        .unwrap();
    let data = event("b", "20260312T090000Z", "");
    api.put(
        alice,
        Kind::Calendar,
        "personal",
        "b.ics",
        &data,
        Condition::None,
    )
    .await
    .unwrap();
    let delta = api
        .changes_since(alice, Kind::Calendar, "personal", all.token)
        .await
        .unwrap();
    assert_eq!(delta.token, 4);
    let by_uri: Vec<(&str, bool)> = delta
        .changed
        .iter()
        .map(|c| (c.uri.as_str(), c.is_deleted))
        .collect();
    assert_eq!(by_uri, [("a.ics", true), ("b.ics", false)]);
    assert!(
        api.changes_since(alice, Kind::Calendar, "personal", 99)
            .await
            .is_err()
    );
}

#[sqlx::test]
async fn time_range_queries_use_the_index_and_expand_recurrences(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    let puts = [
        ("one", event("one", "20260310T090000Z", "")),
        (
            "weekly",
            event("weekly", "20260105T090000Z", "RRULE:FREQ=WEEKLY\r\n"),
        ),
        ("old", event("old", "20200101T090000Z", "")),
    ];
    for (name, data) in &puts {
        api.put(
            alice,
            Kind::Calendar,
            "personal",
            &format!("{name}.ics"),
            data,
            Condition::None,
        )
        .await
        .unwrap();
    }
    let march = (1_772_323_200, 1_775_001_600);
    let found = api
        .in_range(alice, "personal", Some("VEVENT"), Some(march))
        .await
        .unwrap();
    let names: Vec<&str> = found.iter().map(|o| o.uri.as_str()).collect();
    assert_eq!(
        names,
        ["one.ics", "weekly.ics"],
        "the old event is excluded by the index, the open recurrence is kept"
    );
    let mut budget = ical::QUERY_BUDGET;
    let sure: Vec<&str> = found
        .iter()
        .filter(|o| ical::occurs_between(&o.data, march.0, march.1, &mut budget))
        .map(|o| o.uri.as_str())
        .collect();
    assert_eq!(sure, ["one.ics", "weekly.ics"]);
    assert!(
        api.in_range(alice, "personal", Some("VTODO"), None)
            .await
            .unwrap()
            .is_empty()
    );
}

#[sqlx::test]
async fn a_hostile_recurrence_rule_is_stored_cheaply_and_never_expanded_without_limit(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let started = std::time::Instant::now();
    let hostile = event(
        "boom",
        "20260310T090000Z",
        "RRULE:FREQ=SECONDLY;COUNT=999999999\r\n",
    );
    let stored = world
        .cloud
        .collections
        .put(
            alice,
            Kind::Calendar,
            "personal",
            "boom.ics",
            &hostile,
            Condition::None,
        )
        .await
        .unwrap();
    assert_eq!(stored.object.last_end, None);
    let found = world
        .cloud
        .collections
        .in_range(alice, "personal", None, Some((0, 10)))
        .await
        .unwrap();
    let mut budget = ical::QUERY_BUDGET;
    for object in &found {
        ical::occurs_between(&object.data, 0, 10, &mut budget);
    }
    assert!(
        started.elapsed() < std::time::Duration::from_secs(10),
        "{:?}",
        started.elapsed()
    );
    let huge = event(
        "huge",
        "20260310T090000Z",
        &"X-FILL:aaaaaaaaaaaaaaaaaaaa\r\n".repeat(60_000),
    );
    let too_big = world
        .cloud
        .collections
        .put(
            alice,
            Kind::Calendar,
            "personal",
            "huge.ics",
            &huge,
            Condition::None,
        )
        .await;
    assert!(matches!(too_big, Err(Error::Invalid { .. })));
}

#[sqlx::test]
async fn address_books_store_cards_and_search_them(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    for (uid, name, mail) in [
        ("1", "Ada Lovelace", "ada@example.org"),
        ("2", "Grace Hopper", "grace@navy.example"),
    ] {
        let stored = api
            .put(
                alice,
                Kind::AddressBook,
                "contacts",
                &format!("{uid}.vcf"),
                &card(uid, name, mail),
                Condition::None,
            )
            .await
            .unwrap();
        assert_eq!(stored.object.component, "VCARD");
    }
    let found = api
        .search(alice, Kind::AddressBook, "contacts", Some("GRACE"))
        .await
        .unwrap();
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].uri, "2.vcf");
    assert_eq!(
        api.search(alice, Kind::AddressBook, "contacts", None)
            .await
            .unwrap()
            .len(),
        2
    );
    let bad = api
        .put(
            alice,
            Kind::AddressBook,
            "contacts",
            "bad.vcf",
            "BEGIN:VCARD\r\nEND:VCARD\r\n",
            Condition::None,
        )
        .await;
    assert!(matches!(bad, Err(Error::Invalid { .. })));
}

#[sqlx::test]
async fn deleting_a_user_removes_the_calendar_data(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    sqlx::query("UPDATE users SET is_admin = TRUE WHERE id = $1")
        .bind(alice)
        .execute(&world.db)
        .await
        .unwrap();
    let bob = user(&world, "bob").await;
    let data = event("u", "20260310T090000Z", "");
    let api = &world.cloud.collections;
    api.put(
        bob,
        Kind::Calendar,
        "personal",
        "u.ics",
        &data,
        Condition::None,
    )
    .await
    .unwrap();
    api.put(
        bob,
        Kind::AddressBook,
        "contacts",
        "c.vcf",
        &card("c", "Bob", "b@example.org"),
        Condition::None,
    )
    .await
    .unwrap();
    world.cloud.users.delete(bob).await.unwrap();
    for table in ["dav_collections", "dav_objects", "dav_changes"] {
        let left: i64 = sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
            .fetch_one(&world.db)
            .await
            .unwrap();
        assert_eq!(left, 0, "{table}");
    }
}
