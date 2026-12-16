use acloud_core::Error;
use acloud_core::collections::{Kind, NewCollection};
use acloud_core::files::Condition;
use sqlx::PgPool;

use crate::collections::event;
use crate::common::{user, world};

#[sqlx::test]
async fn old_changes_are_pruned_and_tokens_older_than_that_are_refused(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    for name in ["a", "b", "c"] {
        let data = event(name, "20260310T090000Z", "");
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
    sqlx::query("UPDATE dav_changes SET changed_at = 0 WHERE seq <= 2")
        .execute(&world.db)
        .await
        .unwrap();
    assert_eq!(api.prune_changes().await.unwrap(), 2);
    assert_eq!(
        api.prune_changes().await.unwrap(),
        0,
        "nothing more to prune"
    );
    assert!(matches!(
        api.changes_since(alice, Kind::Calendar, "personal", 1)
            .await,
        Err(Error::Invalid { .. })
    ));
    let from_floor = api
        .changes_since(alice, Kind::Calendar, "personal", 2)
        .await
        .unwrap();
    assert_eq!((from_floor.token, from_floor.changed.len()), (3, 1));
    assert_eq!(
        api.changes_since(alice, Kind::Calendar, "personal", 0)
            .await
            .unwrap()
            .changed
            .len(),
        3,
        "a full sync never needs the log"
    );
}

#[sqlx::test]
async fn a_collection_keeps_only_its_latest_changes(db: PgPool) {
    let world = world(db);
    let alice = user(&world, "alice").await;
    let api = &world.cloud.collections;
    let data = event("x", "20260310T090000Z", "");
    api.put(
        alice,
        Kind::Calendar,
        "personal",
        "x.ics",
        &data,
        Condition::None,
    )
    .await
    .unwrap();
    let id: i64 = sqlx::query_scalar("SELECT id FROM dav_collections WHERE owner_id = $1")
        .bind(alice)
        .fetch_one(&world.db)
        .await
        .unwrap();
    sqlx::query("INSERT INTO dav_changes SELECT $1, n, 'x.ics', FALSE, extract(epoch FROM now())::bigint FROM generate_series(2, 10100) n")
        .bind(id)
        .execute(&world.db)
        .await
        .unwrap();
    sqlx::query("UPDATE dav_collections SET sync_seq = 10100 WHERE id = $1")
        .bind(id)
        .execute(&world.db)
        .await
        .unwrap();
    assert_eq!(api.prune_changes().await.unwrap(), 100);
    assert!(
        api.changes_since(alice, Kind::Calendar, "personal", 99)
            .await
            .is_err()
    );
    assert!(
        api.changes_since(alice, Kind::Calendar, "personal", 100)
            .await
            .is_ok()
    );
}

#[sqlx::test]
async fn objects_move_and_copy_between_calendars_of_one_person(db: PgPool) {
    use acloud_core::collections::Transfer;
    let world = world(db);
    let alice = user(&world, "alice").await;
    let mallory = user(&world, "mallory").await;
    let api = &world.cloud.collections;
    let work = NewCollection {
        uri: "work".into(),
        ..NewCollection::default()
    };
    api.create(alice, Kind::Calendar, work).await.unwrap();
    let data = event("trip", "20260310T090000Z", "");
    api.put(
        alice,
        Kind::Calendar,
        "personal",
        "trip.ics",
        &data,
        Condition::None,
    )
    .await
    .unwrap();
    let plan = |is_move, is_overwrite| Transfer {
        from: "personal",
        object: "trip.ics",
        to: "work",
        new_object: "trip.ics",
        is_move,
        is_overwrite,
    };
    let copied = api
        .transfer(alice, Kind::Calendar, plan(false, false))
        .await
        .unwrap();
    assert!(copied.is_created);
    assert!(
        api.object(alice, Kind::Calendar, "personal", "trip.ics")
            .await
            .is_ok(),
        "a copy leaves the source"
    );
    assert!(
        matches!(
            api.transfer(alice, Kind::Calendar, plan(false, false))
                .await,
            Err(Error::Changed)
        ),
        "no overwrite asked"
    );
    assert!(
        !api.transfer(alice, Kind::Calendar, plan(false, true))
            .await
            .unwrap()
            .is_created
    );
    let same_calendar = Transfer {
        from: "personal",
        object: "trip.ics",
        to: "personal",
        new_object: "other.ics",
        is_move: false,
        is_overwrite: true,
    };
    assert!(
        matches!(
            api.transfer(alice, Kind::Calendar, same_calendar).await,
            Err(Error::AlreadyExists(_))
        ),
        "one UID per calendar"
    );
    let moved = Transfer {
        from: "work",
        object: "trip.ics",
        to: "personal",
        new_object: "moved.ics",
        is_move: true,
        is_overwrite: false,
    };
    assert!(
        matches!(
            api.transfer(alice, Kind::Calendar, moved.clone()).await,
            Err(Error::AlreadyExists(_))
        ),
        "the UID is still in personal"
    );
    api.remove(alice, Kind::Calendar, "personal", "trip.ics", None)
        .await
        .unwrap();
    api.transfer(alice, Kind::Calendar, moved).await.unwrap();
    assert!(matches!(
        api.object(alice, Kind::Calendar, "work", "trip.ics").await,
        Err(Error::NotFound)
    ));
    let log = api
        .changes_since(alice, Kind::Calendar, "work", 1)
        .await
        .unwrap();
    assert!(
        log.changed
            .iter()
            .any(|change| change.uri == "trip.ics" && change.is_deleted)
    );
    let foreign = Transfer {
        from: "personal",
        object: "moved.ics",
        to: "personal",
        new_object: "z.ics",
        is_move: true,
        is_overwrite: true,
    };
    assert!(matches!(
        api.transfer(mallory, Kind::Calendar, foreign).await,
        Err(Error::NotFound)
    ));
    let same = Transfer {
        from: "personal",
        object: "moved.ics",
        to: "personal",
        new_object: "moved.ics",
        is_move: true,
        is_overwrite: true,
    };
    assert!(matches!(
        api.transfer(alice, Kind::Calendar, same).await,
        Err(Error::Invalid { .. })
    ));
}
