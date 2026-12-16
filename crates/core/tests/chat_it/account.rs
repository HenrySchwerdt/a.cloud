use acloud_core::backup::AppKey;
use acloud_core::chat::{Membership, NewDevice, Notification};
use acloud_core::users::UserUpdate;
use acloud_core::{Cloud, CloudConfig, Error};
use serde_json::json;
use sqlx::{PgPool, Row};

use crate::common::*;

const KEY: AppKey<'static> = AppKey {
    value: "base64:test-key-for-the-chat-tests",
    from_environment: true,
};

async fn admin(s: &Setup) -> i64 {
    let id = user(s, "root").await;
    sqlx::query("UPDATE users SET is_admin = TRUE WHERE id = $1")
        .bind(id)
        .execute(&s.db)
        .await
        .unwrap();
    id
}

async fn count(s: &Setup, table: &str) -> i64 {
    sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
        .fetch_one(&s.db)
        .await
        .unwrap()
}

async fn with_chat_footprint(s: &Setup, bob: i64) -> (String, String) {
    let chat = &s.cloud.chat;
    let (device, token) = chat
        .create_device(&NewDevice {
            user_id: bob,
            device_id: None,
            display_name: "Phone",
            ip: "",
        })
        .await
        .unwrap();
    chat.upload_device_keys(bob, &device.device_id, &json!({"k": 1}))
        .await
        .unwrap();
    chat.upload_one_time_keys(
        bob,
        &device.device_id,
        &[acloud_core::chat::OneTimeKey {
            algorithm: "a".to_owned(),
            key_id: "1".to_owned(),
            key: json!({}),
        }],
    )
    .await
    .unwrap();
    chat.upload_cross_signing_keys(bob, &[("master".to_owned(), json!({"m": 1}))])
        .await
        .unwrap();
    chat.create_backup_version(bob, "alg", &json!({}))
        .await
        .unwrap();
    chat.set_account_data(bob, None, "m.push_rules", &json!({}))
        .await
        .unwrap();
    chat.send_to_device(
        "@x:y",
        "m.dummy",
        &[acloud_core::chat::ToDeviceDelivery {
            user_id: bob,
            device_id: None,
            content: json!({}),
        }],
    )
    .await
    .unwrap();
    (device.device_id, token)
}

#[sqlx::test]
async fn disabling_an_account_kills_its_devices_at_once(db: PgPool) {
    let s = setup(db).await;
    admin(&s).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let (_, token) = with_chat_footprint(&s, bob).await;
    let (_, other) = with_chat_footprint(&s, ann).await;
    assert!(
        s.cloud
            .chat
            .authenticate_device(&token)
            .await
            .unwrap()
            .is_some()
    );

    let current = s.cloud.users.find(bob).await.unwrap();
    s.cloud
        .users
        .update(
            bob,
            &UserUpdate {
                display_name: current.display_name,
                email: None,
                is_admin: false,
                is_disabled: true,
                quota_bytes: None,
            },
        )
        .await
        .unwrap();

    assert!(
        s.cloud
            .chat
            .authenticate_device(&token)
            .await
            .unwrap()
            .is_none()
    );
    assert!(
        s.cloud
            .chat
            .authenticate_device(&other)
            .await
            .unwrap()
            .is_some()
    );
    assert!(s.cloud.chat.devices(bob).await.unwrap().is_empty());
}

#[sqlx::test]
async fn a_disabled_account_loses_devices_keys_and_queues_but_not_other_peoples_data(db: PgPool) {
    let s = setup(db).await;
    admin(&s).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    with_chat_footprint(&s, bob).await;
    with_chat_footprint(&s, ann).await;
    sqlx::query("UPDATE users SET is_disabled = TRUE WHERE id = $1")
        .bind(bob)
        .execute(&s.db)
        .await
        .unwrap();
    for table in [
        "chat_devices",
        "chat_device_keys",
        "chat_one_time_keys",
        "chat_to_device",
    ] {
        let mine: i64 =
            sqlx::query_scalar(&format!("SELECT count(*) FROM {table} WHERE user_id = $1"))
                .bind(bob)
                .fetch_one(&s.db)
                .await
                .unwrap();
        assert_eq!(mine, 0, "{table}");
        let theirs: i64 =
            sqlx::query_scalar(&format!("SELECT count(*) FROM {table} WHERE user_id = $1"))
                .bind(ann)
                .fetch_one(&s.db)
                .await
                .unwrap();
        assert!(theirs >= 1, "{table}");
    }
    sqlx::query("UPDATE users SET is_disabled = FALSE WHERE id = $1")
        .bind(bob)
        .execute(&s.db)
        .await
        .unwrap();
    assert!(s.cloud.chat.devices(bob).await.unwrap().is_empty());
}

#[sqlx::test]
async fn deleting_an_account_wipes_memberships_keys_and_queues(db: PgPool) {
    let s = setup(db).await;
    admin(&s).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let room = create_room(&s, "r", ("ann", ann)).await;
    change_member(&s, &room, "bob", ("bob", bob), Membership::Join).await;
    let said = say(&s, &room, "bob", "hello from bob").await;
    with_chat_footprint(&s, bob).await;
    s.cloud
        .chat
        .set_receipt(&room, bob, "m.read", None, &said.event_id, 5)
        .await
        .unwrap();
    let events_before = count(&s, "chat_events").await;

    s.cloud.users.delete(bob).await.unwrap();

    for table in [
        "chat_devices",
        "chat_device_keys",
        "chat_one_time_keys",
        "chat_to_device",
        "chat_cross_signing_keys",
        "chat_key_backup_versions",
        "chat_account_data",
        "chat_memberships",
        "chat_visibility_spans",
        "chat_receipts",
        "chat_notifications",
    ] {
        let mine: i64 =
            sqlx::query_scalar(&format!("SELECT count(*) FROM {table} WHERE user_id = $1"))
                .bind(bob)
                .fetch_one(&s.db)
                .await
                .unwrap_or(0);
        assert_eq!(mine, 0, "{table}");
    }
    assert_eq!(count(&s, "chat_events").await, events_before);
    assert_eq!(count(&s, "chat_key_backup_keys").await, 0);
    let ann_view = s
        .cloud
        .chat
        .members(&room, ann, Some(Membership::Join))
        .await
        .unwrap();
    assert_eq!(ann_view.len(), 2);
    assert!(
        s.cloud
            .chat
            .rooms_of_user(bob, None, 10, 0)
            .await
            .unwrap()
            .is_empty()
    );
    assert_eq!(
        s.cloud
            .chat
            .member_user_ids(&room, Membership::Join)
            .await
            .unwrap(),
        vec![ann]
    );
    let changes = s.cloud.chat.device_list_changes(0, None).await.unwrap();
    assert!(changes.contains(&bob));
}

fn notify(user_id: i64, highlight: bool) -> Notification {
    Notification {
        user_id,
        highlight,
        thread_id: String::new(),
    }
}

#[sqlx::test]
async fn unread_counts_follow_receipts_and_membership(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let carol = user(&s, "carol").await;
    let room = create_room(&s, "r", ("ann", ann)).await;
    change_member(&s, &room, "bob", ("bob", bob), Membership::Join).await;
    let chat = &s.cloud.chat;
    let send = |text: &'static str, highlight: bool| {
        let (s, room) = (&s, room.clone());
        async move {
            append(s, &room, |head| {
                let mut new = event(
                    head,
                    "m.room.message",
                    None,
                    &mxid("ann"),
                    json!({"body": text}),
                );
                new.notifications = vec![notify(bob, highlight), notify(carol, false)];
                new
            })
            .await
        }
    };
    let first = send("one", false).await;
    let second = send("two", true).await;
    send("three", false).await;

    let counts = chat.unread_in_room(bob, &room).await.unwrap();
    assert_eq!((counts.notification_count, counts.highlight_count), (3, 1));
    assert_eq!(chat.unread_total(bob).await.unwrap(), 3);
    assert_eq!(chat.unread_total(carol).await.unwrap(), 0);
    assert_eq!(chat.unread_total(ann).await.unwrap(), 0);

    assert!(
        chat.set_receipt(&room, bob, "m.read", None, &second.event_id, 10)
            .await
            .unwrap()
    );
    let counts = chat.unread_in_room(bob, &room).await.unwrap();
    assert_eq!((counts.notification_count, counts.highlight_count), (1, 0));
    assert!(
        !chat
            .set_receipt(&room, bob, "m.read", None, &first.event_id, 11)
            .await
            .unwrap()
    );
    assert_eq!(chat.unread_counts(bob).await.unwrap().len(), 1);

    let listed = chat.notifications(bob, None, false, 10).await.unwrap();
    assert_eq!(
        listed.iter().map(|row| row.is_read).collect::<Vec<_>>(),
        vec![false, true, true]
    );
    assert_eq!(
        chat.notifications(bob, None, true, 10).await.unwrap().len(),
        1
    );

    chat.set_read_markers(
        &room,
        bob,
        Some(&first.event_id),
        None,
        Some(&listed[0].event_id),
        12,
    )
    .await
    .unwrap();
    assert_eq!(chat.unread_total(bob).await.unwrap(), 0);
    let fully = chat
        .account_data(bob, Some(&room), "m.fully_read")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(fully["event_id"], first.event_id);

    change_member(&s, &room, "bob", ("bob", bob), Membership::Leave).await;
    send("while bob is gone", false).await;
    assert_eq!(chat.unread_total(bob).await.unwrap(), 0);
    assert_eq!(chat.prune_notifications(i64::MAX).await.unwrap(), 3);
}

#[sqlx::test]
async fn receipts_are_scoped_to_members_and_private_ones_stay_private(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let carol = user(&s, "carol").await;
    let room = create_room(&s, "r", ("ann", ann)).await;
    let before = say(&s, &room, "ann", "before bob").await;
    change_member(&s, &room, "bob", ("bob", bob), Membership::Join).await;
    let after = say(&s, &room, "ann", "after bob").await;
    let chat = &s.cloud.chat;
    let start = chat.max_ephemeral_pos().await.unwrap();

    assert!(matches!(
        chat.set_receipt(&room, carol, "m.read", None, &after.event_id, 1)
            .await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(
        chat.set_receipt(&room, bob, "m.read", None, &before.event_id, 1)
            .await,
        Err(Error::NotFound)
    ));
    chat.set_receipt(&room, bob, "m.read", None, &after.event_id, 1)
        .await
        .unwrap();
    chat.set_receipt(&room, bob, "m.read.private", None, &after.event_id, 1)
        .await
        .unwrap();
    chat.set_receipt(&room, ann, "m.read", Some("main"), &after.event_id, 1)
        .await
        .unwrap();

    let ann_sees = chat.receipts_since(ann, start).await.unwrap();
    assert_eq!(ann_sees.len(), 2);
    assert!(
        ann_sees
            .iter()
            .all(|receipt| receipt.receipt_type == "m.read")
    );
    let bob_sees = chat.receipts_since(bob, start).await.unwrap();
    assert_eq!(bob_sees.len(), 3);
    assert!(chat.receipts_since(carol, start).await.unwrap().is_empty());
    assert!(
        chat.receipts_since(ann, chat.max_ephemeral_pos().await.unwrap())
            .await
            .unwrap()
            .is_empty()
    );
    assert_eq!(chat.room_receipts(&room, ann).await.unwrap().len(), 2);
    assert!(matches!(
        chat.room_receipts(&room, carol).await,
        Err(Error::Forbidden)
    ));
}

#[sqlx::test]
async fn account_data_is_per_user_and_per_room(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let room = create_room(&s, "r", ("ann", ann)).await;
    let chat = &s.cloud.chat;
    let start = chat.max_ephemeral_pos().await.unwrap();
    chat.set_account_data(ann, None, "m.direct", &json!({"@x:y": [room]}))
        .await
        .unwrap();
    chat.set_account_data(
        ann,
        Some(&room),
        "m.tag",
        &json!({"tags": {"m.favourite": {}}}),
    )
    .await
    .unwrap();
    assert!(matches!(
        chat.set_account_data(bob, Some(&room), "m.tag", &json!({}))
            .await,
        Err(Error::Forbidden)
    ));
    chat.set_account_data(bob, None, "m.direct", &json!({}))
        .await
        .unwrap();

    assert_eq!(
        chat.account_data(ann, None, "m.direct")
            .await
            .unwrap()
            .unwrap()["@x:y"][0],
        room
    );
    assert!(
        chat.account_data(ann, None, "m.tag")
            .await
            .unwrap()
            .is_none()
    );
    assert!(
        chat.account_data(bob, Some(&room), "m.tag")
            .await
            .unwrap()
            .is_none()
    );
    let changes = chat.account_data_since(ann, start).await.unwrap();
    assert_eq!(changes.len(), 2);
    assert_eq!(
        changes.iter().filter(|item| item.room_id.is_some()).count(),
        1
    );
    let latest = changes.iter().map(|item| item.stream_pos).max().unwrap();
    assert!(
        chat.account_data_since(ann, latest)
            .await
            .unwrap()
            .is_empty()
    );
    chat.set_account_data(ann, None, "m.direct", &json!({"new": true}))
        .await
        .unwrap();
    assert_eq!(chat.account_data_since(ann, latest).await.unwrap().len(), 1);
    assert!(
        chat.set_account_data(ann, None, "", &json!({}))
            .await
            .is_err()
    );
}

#[sqlx::test]
async fn a_backup_and_restore_carries_every_chat_table(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let room = create_room(&s, "r", ("ann", ann)).await;
    change_member(&s, &room, "bob", ("bob", bob), Membership::Join).await;
    let said = say(&s, &room, "bob", "persist me").await;
    with_chat_footprint(&s, bob).await;
    s.cloud
        .chat
        .set_receipt(&room, ann, "m.read", None, &said.event_id, 5)
        .await
        .unwrap();
    let body = bytes::Bytes::from_static(b"media bytes");
    let media = s
        .cloud
        .chat
        .store_media(
            bob,
            "text/plain",
            None,
            futures_util::stream::iter([Ok::<_, std::io::Error>(body)]),
            None,
        )
        .await
        .unwrap();

    let dir = tempfile::tempdir().unwrap();
    let manifest = s.cloud.backups.create(dir.path(), KEY).await.unwrap();
    let tables: Vec<String> = sqlx::query_scalar(
        "SELECT relname::text FROM pg_class WHERE relkind = 'r' AND relname LIKE 'chat\\_%' ORDER BY relname",
    )
    .fetch_all(&s.db)
    .await
    .unwrap();
    assert_eq!(tables.len(), 26);
    for table in &tables {
        assert!(
            manifest.tables.iter().any(|entry| &entry.name == table),
            "{table} missing from the backup"
        );
    }

    let name = format!(
        "acloud_t_{}_{}",
        acloud_core::secret::unix_now(),
        acloud_core::secret::random_token(10).to_lowercase()
    );
    sqlx::query(&format!("CREATE DATABASE \"{name}\""))
        .execute(&s.db)
        .await
        .unwrap();
    let url = std::env::var("DATABASE_URL").unwrap();
    let (server, _) = url.rsplit_once('/').unwrap();
    let data = tempfile::tempdir().unwrap();
    let other = Cloud::open(&CloudConfig {
        database_url: format!("{server}/{name}"),
        data: data.path().to_path_buf(),
        max_connections: 4,
    })
    .await
    .unwrap();
    other.backups.restore(dir.path(), KEY).await.unwrap();

    for table in &tables {
        let sql = format!(
            "SELECT COALESCE(string_agg(j, E'\\n' ORDER BY j), '') FROM (SELECT row_to_json(t)::text AS j FROM \"{table}\" t) x"
        );
        let left: String = sqlx::query(&sql).fetch_one(&s.db).await.unwrap().get(0);
        let right: String = sqlx::query(&sql).fetch_one(&other.db).await.unwrap().get(0);
        assert_eq!(left, right, "{table}");
    }
    let restored = other
        .chat
        .timeline(
            &room,
            bob,
            acloud_core::chat::Direction::Forward,
            None,
            None,
            50,
        )
        .await
        .unwrap();
    assert!(bodies(&restored.events).contains(&"persist me".to_owned()));
    assert_eq!(
        other.chat.max_stream_pos().await.unwrap(),
        s.cloud.chat.max_stream_pos().await.unwrap()
    );
    let restored_media = other.chat.media(&media.media_id).await.unwrap();
    assert_eq!(restored_media.size, 11);
    let mut stream = other.chat.read_media(&restored_media, 0, 11).await.unwrap();
    let mut read = Vec::new();
    while let Some(chunk) = futures_util::StreamExt::next(&mut stream).await {
        read.extend_from_slice(&chunk.unwrap());
    }
    assert_eq!(read, b"media bytes");
    let mut tx = other.chat.lock_room(&room).await.unwrap();
    let next = event(
        tx.head(),
        "m.room.message",
        None,
        &mxid("ann"),
        json!({"body": "after restore"}),
    );
    let appended = tx.insert(next).await.unwrap();
    tx.commit().await.unwrap();
    assert!(appended.stream_pos > said.stream_pos);
    assert!(appended.depth > said.depth);
}

#[sqlx::test]
async fn login_tokens_are_single_use_and_expire(db: PgPool) {
    let s = setup(db).await;
    let alice = user(&s, "alice").await;
    let token = s.cloud.chat.issue_login_token(alice, 60).await.unwrap();
    assert_eq!(
        s.cloud.chat.redeem_login_token(&token).await.unwrap(),
        alice
    );
    assert!(matches!(
        s.cloud.chat.redeem_login_token(&token).await,
        Err(Error::Unauthorized)
    ));
    let late = s.cloud.chat.issue_login_token(alice, 1).await.unwrap();
    sqlx::query("UPDATE chat_login_tokens SET expires_at = 0")
        .execute(&s.db)
        .await
        .unwrap();
    assert!(s.cloud.chat.redeem_login_token(&late).await.is_err());
}

#[sqlx::test]
async fn usernames_resolve_in_both_directions(db: PgPool) {
    let s = setup(db).await;
    let alice = user(&s, "alice").await;
    let names = s.cloud.chat.usernames(&[alice]).await.unwrap();
    assert_eq!(names, vec![(alice, "alice".to_owned())]);
    let ids = s
        .cloud
        .chat
        .user_ids_of(&["alice".to_owned()])
        .await
        .unwrap();
    assert_eq!(ids, vec![(alice, "alice".to_owned())]);
}

#[sqlx::test]
async fn blocking_hides_people_in_both_directions(db: PgPool) {
    let s = setup(db).await;
    let alice = user(&s, "alice").await;
    let bob = user(&s, "bob").await;
    let carol = user(&s, "carol").await;
    assert!(!s.cloud.chat.is_blocked_between(alice, bob).await.unwrap());
    s.cloud.chat.block_user(alice, bob).await.unwrap();
    assert!(s.cloud.chat.is_blocked_between(bob, alice).await.unwrap());
    let seen: Vec<String> = s
        .cloud
        .chat
        .search_people(bob, "", 10)
        .await
        .unwrap()
        .into_iter()
        .map(|row| row.1)
        .collect();
    assert_eq!(seen, vec!["carol".to_owned()]);
    s.cloud.chat.unblock_user(alice, bob).await.unwrap();
    assert!(!s.cloud.chat.is_blocked_between(alice, bob).await.unwrap());
    let _ = carol;
}
