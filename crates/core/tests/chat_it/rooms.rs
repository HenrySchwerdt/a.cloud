use std::collections::HashSet;

use crate::common::*;
use acloud_core::chat::{
    EncryptionPolicy, NewRoom, RoomKind, Txn, derive_server_name, is_provisional_name,
};
use acloud_core::{Cloud, Error};
use serde_json::json;
use sqlx::PgPool;

#[test]
fn the_server_name_comes_from_the_public_url() {
    assert_eq!(
        derive_server_name("https://www.Cloud.Example.org/path?q=1").as_deref(),
        Some("cloud.example.org")
    );
    assert_eq!(
        derive_server_name("https://cloud.example.org:8448").as_deref(),
        Some("cloud.example.org:8448")
    );
    assert_eq!(
        derive_server_name("http://localhost:8080/").as_deref(),
        Some("localhost:8080")
    );
    assert_eq!(derive_server_name("https://:443"), None);
    assert!(is_provisional_name("localhost:8080"));
    assert!(is_provisional_name("192.168.1.4"));
    assert!(is_provisional_name("[::1]:8448"));
    assert!(!is_provisional_name("cloud.example.org"));
}

#[sqlx::test]
async fn the_server_name_follows_the_url_until_the_first_room_then_locks(db: PgPool) {
    let dir = tempfile::tempdir().unwrap();
    let cloud = Cloud::with_pool(db.clone(), dir.path()).unwrap();
    let chat = &cloud.chat;
    assert_eq!(chat.server_name().await.unwrap(), None);

    let first = chat
        .ensure_server_name("https://old.example.org")
        .await
        .unwrap();
    assert_eq!(first.server_name, "old.example.org");
    let moved = chat
        .ensure_server_name("https://www.new.example.org")
        .await
        .unwrap();
    assert_eq!(moved.server_name, "new.example.org");

    let custom = chat.set_server_name("Chat.Example.Org").await.unwrap();
    assert_eq!(custom.server_name, "chat.example.org");
    assert!(custom.is_custom && !custom.is_locked());
    let kept = chat
        .ensure_server_name("https://other.example.org")
        .await
        .unwrap();
    assert_eq!(kept.server_name, "chat.example.org");
    assert!(chat.set_server_name("not a name").await.is_err());

    let s = Setup {
        cloud: Cloud::with_pool(db.clone(), dir.path()).unwrap(),
        db,
        _dir: dir,
    };
    let ann = user(&s, "ann").await;
    create_room(&s, "one", ("ann", ann)).await;

    let locked = s.cloud.chat.server_name().await.unwrap().unwrap();
    assert!(locked.is_locked());
    assert!(matches!(
        s.cloud.chat.set_server_name("else.example.org").await,
        Err(Error::Locked)
    ));
    let still = s
        .cloud
        .chat
        .ensure_server_name("https://third.example.org")
        .await
        .unwrap();
    assert_eq!(still.server_name, "chat.example.org");
    let raw = sqlx::query("UPDATE chat_server SET server_name = 'x.example.org'")
        .execute(&s.db)
        .await;
    assert!(raw.is_err());
}

#[sqlx::test]
async fn a_provisional_server_name_is_never_locked(db: PgPool) {
    let dir = tempfile::tempdir().unwrap();
    let cloud = Cloud::with_pool(db.clone(), dir.path()).unwrap();
    cloud.chat.set_server_name("localhost:8080").await.unwrap();
    let s = Setup {
        cloud,
        db,
        _dir: dir,
    };
    let ann = user(&s, "ann").await;
    create_room(&s, "one", ("ann", ann)).await;
    assert!(
        !s.cloud
            .chat
            .server_name()
            .await
            .unwrap()
            .unwrap()
            .is_locked()
    );
    let renamed = s
        .cloud
        .chat
        .set_server_name("chat.example.org")
        .await
        .unwrap();
    assert_eq!(renamed.server_name, "chat.example.org");
    create_room(&s, "two", ("ann", ann)).await;
    assert!(
        s.cloud
            .chat
            .server_name()
            .await
            .unwrap()
            .unwrap()
            .is_locked()
    );
}

#[sqlx::test]
async fn a_room_needs_a_server_name(db: PgPool) {
    let dir = tempfile::tempdir().unwrap();
    let cloud = Cloud::with_pool(db, dir.path()).unwrap();
    let made = cloud
        .chat
        .create_room(&NewRoom {
            room_id: "!a:x".to_owned(),
            room_version: "11".to_owned(),
            creator_id: None,
            kind: RoomKind::Dm,
            group_id: None,
            team_folder_id: None,
            encryption_policy: EncryptionPolicy::Required,
        })
        .await;
    assert!(matches!(
        made,
        Err(Error::Invalid {
            field: "server_name",
            ..
        })
    ));
}

#[sqlx::test]
async fn the_signing_key_is_created_once(db: PgPool) {
    let s = setup(db).await;
    let (a, b) = tokio::join!(s.cloud.chat.signing_key(), s.cloud.chat.signing_key());
    let (a, b) = (a.unwrap(), b.unwrap());
    assert_eq!(a, b);
    assert!(a.key_id.starts_with("ed25519:"));
    assert_ne!(a.seed, [0_u8; 32]);
    assert_eq!(s.cloud.chat.signing_key().await.unwrap(), a);
}

#[sqlx::test(migrations = "./migrations")]
async fn concurrent_writers_give_strictly_linear_depth(db: PgPool) {
    let s = std::sync::Arc::new(setup(db).await);
    let ann = user(&s, "ann").await;
    let room_id = create_room(&s, "busy", ("ann", ann)).await;
    let other = create_room(&s, "other", ("ann", ann)).await;
    let mut tasks = Vec::new();
    for writer in 0..8 {
        let (s, room_id, other) = (s.clone(), room_id.clone(), other.clone());
        tasks.push(tokio::spawn(async move {
            for round in 0..6 {
                say(&s, &room_id, "ann", &format!("w{writer}-{round}")).await;
                say(&s, &other, "ann", &format!("o{writer}-{round}")).await;
            }
        }));
    }
    for task in tasks {
        task.await.unwrap();
    }
    let rows: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT depth, stream_pos FROM chat_events WHERE room_id = $1 ORDER BY depth",
    )
    .bind(&room_id)
    .fetch_all(&s.db)
    .await
    .unwrap();
    assert_eq!(rows.len(), 2 + 48);
    for (index, (depth, _)) in rows.iter().enumerate() {
        assert_eq!(*depth, i64::try_from(index).unwrap() + 1);
    }
    assert!(rows.windows(2).all(|pair| pair[0].1 < pair[1].1));
    let positions: Vec<i64> = sqlx::query_scalar("SELECT stream_pos FROM chat_events")
        .fetch_all(&s.db)
        .await
        .unwrap();
    let unique: HashSet<i64> = positions.iter().copied().collect();
    assert_eq!(unique.len(), positions.len());
    assert_eq!(
        s.cloud.chat.max_stream_pos().await.unwrap(),
        *positions.iter().max().unwrap()
    );
    let head = s.cloud.chat.room(&room_id).await.unwrap();
    assert_eq!(head.depth, 50);
}

#[sqlx::test]
async fn a_stale_head_is_refused(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let room_id = create_room(&s, "r", ("ann", ann)).await;
    let mut tx = s.cloud.chat.lock_room(&room_id).await.unwrap();
    let mut new = event(
        tx.head(),
        "m.room.message",
        None,
        &mxid("ann"),
        json!({"body": "x"}),
    );
    new.depth += 1;
    assert!(matches!(tx.insert(new).await, Err(Error::Changed)));
    let mut new = event(
        tx.head(),
        "m.room.message",
        None,
        &mxid("ann"),
        json!({"body": "x"}),
    );
    new.prev_event = Some("$other".to_owned());
    assert!(matches!(tx.insert(new).await, Err(Error::Changed)));
    let mut new = event(
        tx.head(),
        "m.room.member",
        Some("@x:y"),
        &mxid("ann"),
        json!({}),
    );
    new.member = None;
    assert!(matches!(tx.insert(new).await, Err(Error::Invalid { .. })));
}

#[sqlx::test]
async fn a_transaction_id_returns_the_earlier_event(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let room_id = create_room(&s, "r", ("ann", ann)).await;
    let send = |text: &'static str, device: &'static str| {
        let (s, room_id) = (&s, room_id.clone());
        async move {
            append(s, &room_id, |head| {
                let mut new = event(
                    head,
                    "m.room.message",
                    None,
                    &mxid("ann"),
                    json!({"body": text}),
                );
                new.txn = Some(Txn {
                    user_id: ann,
                    device_id: device.to_owned(),
                    txn_id: "t1".to_owned(),
                });
                new
            })
            .await
        }
    };
    let first = send("hello", "DEV1").await;
    let again = send("hello", "DEV1").await;
    assert!(!first.is_duplicate && again.is_duplicate);
    assert_eq!(first.event_id, again.event_id);
    assert_eq!(first.stream_pos, again.stream_pos);
    let other_device = send("hello", "DEV2").await;
    assert_ne!(other_device.event_id, first.event_id);
    let count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM chat_events WHERE event_type = 'm.room.message'")
            .fetch_one(&s.db)
            .await
            .unwrap();
    assert_eq!(count, 2);
    let mut tx = s.cloud.chat.lock_room(&room_id).await.unwrap();
    assert_eq!(
        tx.find_txn(ann, "DEV1", "t1").await.unwrap(),
        Some(first.event_id)
    );
    assert_eq!(tx.find_txn(ann, "DEV1", "nope").await.unwrap(), None);
}
