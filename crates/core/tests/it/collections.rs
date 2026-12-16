use acloud_core::Error;
use acloud_core::collections::{CollectionPatch, Kind, NewCollection};
use acloud_core::files::Condition;
use sqlx::PgPool;

use crate::common::{user, world};

pub(crate) fn event(uid: &str, start: &str, extra: &str) -> String {
    format!(
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//test//EN\r\nBEGIN:VEVENT\r\nUID:{uid}\r\nDTSTAMP:20260101T000000Z\r\nDTSTART:{start}\r\nDTEND:{start}\r\nSUMMARY:Meeting {uid}\r\n{extra}END:VEVENT\r\nEND:VCALENDAR\r\n"
    )
}

pub(crate) fn card(uid: &str, name: &str, email: &str) -> String {
    format!(
        "BEGIN:VCARD\r\nVERSION:3.0\r\nUID:{uid}\r\nFN:{name}\r\nEMAIL:{email}\r\nEND:VCARD\r\n"
    )
}

#[sqlx::test]
async fn everybody_gets_one_default_calendar_and_address_book(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let calendars = world
        .cloud
        .collections
        .list(alice, Kind::Calendar)
        .await
        .unwrap();
    assert_eq!(calendars.len(), 1);
    assert!(calendars[0].is_default && calendars[0].uri == "personal");
    assert_eq!(calendars[0].components, ["VEVENT", "VTODO", "VJOURNAL"]);
    let books = world
        .cloud
        .collections
        .list(alice, Kind::AddressBook)
        .await
        .unwrap();
    assert!(books.len() == 1 && books[0].is_default && books[0].uri == "contacts");
    assert_eq!(
        world
            .cloud
            .collections
            .list(alice, Kind::Calendar)
            .await
            .unwrap()
            .len(),
        1,
        "listing again adds nothing"
    );
}

#[sqlx::test]
async fn collections_can_be_created_changed_and_deleted_but_the_default_stays(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    let work = NewCollection {
        uri: "work".into(),
        display_name: "Work".into(),
        color: "#112233".into(),
        ..NewCollection::default()
    };
    let created = api
        .create(alice, Kind::Calendar, work.clone())
        .await
        .unwrap();
    assert!(!created.is_default && created.color == "#112233");
    assert!(matches!(
        api.create(alice, Kind::Calendar, work).await,
        Err(Error::AlreadyExists(_))
    ));
    let patch = CollectionPatch {
        display_name: Some("Job".into()),
        ..CollectionPatch::default()
    };
    assert_eq!(
        api.update(alice, Kind::Calendar, "work", patch)
            .await
            .unwrap()
            .display_name,
        "Job"
    );
    assert!(matches!(
        api.delete(alice, Kind::Calendar, "personal").await,
        Err(Error::Forbidden)
    ));
    api.delete(alice, Kind::Calendar, "work").await.unwrap();
    assert!(matches!(
        api.find(alice, Kind::Calendar, "work").await,
        Err(Error::NotFound)
    ));
    let bad = NewCollection {
        uri: "a/b".into(),
        ..NewCollection::default()
    };
    assert!(matches!(
        api.create(alice, Kind::Calendar, bad).await,
        Err(Error::Invalid { .. })
    ));
}

#[sqlx::test]
async fn the_number_of_collections_is_limited(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    for index in 0..99 {
        let new = NewCollection {
            uri: format!("c{index}"),
            ..NewCollection::default()
        };
        api.create(alice, Kind::Calendar, new).await.unwrap();
    }
    let one_more = NewCollection {
        uri: "overflow".into(),
        ..NewCollection::default()
    };
    assert!(matches!(
        api.create(alice, Kind::Calendar, one_more).await,
        Err(Error::QuotaExceeded)
    ));
}

#[sqlx::test]
async fn objects_follow_etags_conditions_and_unique_uids(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    let data = event("u1", "20260310T090000Z", "");
    let first = api
        .put(
            alice,
            Kind::Calendar,
            "personal",
            "u1.ics",
            &data,
            Condition::MustNotExist,
        )
        .await
        .unwrap();
    assert!(first.is_created && first.object.component == "VEVENT" && first.object.uid == "u1");
    let again = api
        .put(
            alice,
            Kind::Calendar,
            "personal",
            "u1.ics",
            &data,
            Condition::MustNotExist,
        )
        .await;
    assert!(matches!(again, Err(Error::Changed)));
    let stale = api
        .put(
            alice,
            Kind::Calendar,
            "personal",
            "u1.ics",
            &data,
            Condition::EtagIs("stale".into()),
        )
        .await;
    assert!(matches!(stale, Err(Error::Changed)));
    let updated = event("u1", "20260311T090000Z", "");
    let second = api
        .put(
            alice,
            Kind::Calendar,
            "personal",
            "u1.ics",
            &updated,
            Condition::EtagIs(first.object.etag.clone()),
        )
        .await
        .unwrap();
    assert!(!second.is_created && second.object.etag != first.object.etag);
    let clash = api
        .put(
            alice,
            Kind::Calendar,
            "personal",
            "other.ics",
            &data,
            Condition::None,
        )
        .await;
    assert!(
        matches!(clash, Err(Error::AlreadyExists(_))),
        "one UID per calendar"
    );
    let wrong_kind = api
        .put(
            alice,
            Kind::AddressBook,
            "contacts",
            "x.vcf",
            &data,
            Condition::None,
        )
        .await;
    assert!(matches!(wrong_kind, Err(Error::Invalid { .. })));
    let removal = api
        .remove(alice, Kind::Calendar, "personal", "u1.ics", Some("stale"))
        .await;
    assert!(matches!(removal, Err(Error::Changed)));
    api.remove(
        alice,
        Kind::Calendar,
        "personal",
        "u1.ics",
        Some(&second.object.etag),
    )
    .await
    .unwrap();
    assert!(matches!(
        api.object(alice, Kind::Calendar, "personal", "u1.ics")
            .await,
        Err(Error::NotFound)
    ));
}

#[sqlx::test]
async fn other_people_cannot_see_or_touch_anything(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let mallory = user(&world, "mallory").await;
    let api = &world.cloud.collections;
    let data = event("secret", "20260310T090000Z", "");
    api.put(
        alice,
        Kind::Calendar,
        "personal",
        "s.ics",
        &data,
        Condition::None,
    )
    .await
    .unwrap();
    api.list(mallory, Kind::Calendar).await.unwrap();
    assert!(matches!(
        api.object(mallory, Kind::Calendar, "personal", "s.ics")
            .await,
        Err(Error::NotFound)
    ));
    assert_eq!(
        api.heads(mallory, Kind::Calendar, "personal")
            .await
            .unwrap()
            .len(),
        0,
        "her own empty calendar has the same name"
    );
    let overwrite = api
        .put(
            mallory,
            Kind::Calendar,
            "personal",
            "s.ics",
            &data.replace("secret", "mine"),
            Condition::None,
        )
        .await
        .unwrap();
    assert!(overwrite.is_created, "her object, not alice's");
    assert_eq!(
        api.object(alice, Kind::Calendar, "personal", "s.ics")
            .await
            .unwrap()
            .uid,
        "secret"
    );
    assert!(matches!(
        api.find(alice, Kind::Calendar, "nope").await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        api.remove(mallory, Kind::Calendar, "personal", "ghost.ics", None)
            .await,
        Err(Error::NotFound)
    ));
}
