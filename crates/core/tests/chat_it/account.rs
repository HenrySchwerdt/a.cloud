use acloud_core::Error;
use acloud_core::backup::AppKey;
use acloud_core::chat::{Membership, NewDevice, Notification};
use acloud_core::users::UserUpdate;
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
