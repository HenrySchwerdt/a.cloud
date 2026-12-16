use std::collections::HashSet;
use std::time::Duration;

use acloud_core::Error;
use acloud_core::chat::{
    BackupKey, FallbackKey, KeySignature, Membership, NewDevice, Notice, OneTimeKey,
    ToDeviceDelivery, Wake,
};
use serde_json::json;
use sqlx::PgPool;

use crate::common::*;

async fn login(s: &Setup, user_id: i64, name: &str) -> (String, String) {
    let (device, token) = s
        .cloud
        .chat
        .create_device(&NewDevice {
            user_id,
            device_id: None,
            display_name: name,
            ip: "10.0.0.1",
        })
        .await
        .unwrap();
    (device.device_id, token)
}

fn otk(index: usize) -> OneTimeKey {
    OneTimeKey {
        algorithm: "signed_curve25519".to_owned(),
        key_id: format!("AAAA{index}"),
        key: json!({ "key": format!("key{index}") }),
    }
}

#[sqlx::test]
async fn device_tokens_authenticate_until_the_device_dies(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let (device, token) = login(&s, ann, "Phone").await;
    let chat = &s.cloud.chat;
    let auth = chat.authenticate_device(&token).await.unwrap().unwrap();
    assert_eq!(
        (auth.user_id, auth.device_id.as_str()),
        (ann, device.as_str())
    );
    assert!(
        chat.authenticate_device("acm_wrong")
            .await
            .unwrap()
            .is_none()
    );
    assert!(!token.contains(&device) || token.starts_with("acm_"));

    let (again, fresh) = chat
        .create_device(&NewDevice {
            user_id: ann,
            device_id: Some(&device),
            display_name: "Phone 2",
            ip: "",
        })
        .await
        .unwrap();
    assert_eq!(again.device_id, device);
    assert!(chat.authenticate_device(&token).await.unwrap().is_none());
    assert!(chat.authenticate_device(&fresh).await.unwrap().is_some());
    assert_eq!(chat.devices(ann).await.unwrap().len(), 1);

    chat.rename_device(ann, &device, "Renamed").await.unwrap();
    assert_eq!(
        chat.device(ann, &device).await.unwrap().display_name,
        "Renamed"
    );
    chat.delete_device(ann, &device).await.unwrap();
    assert!(chat.authenticate_device(&fresh).await.unwrap().is_none());
    assert!(matches!(
        chat.delete_device(ann, &device).await,
        Err(Error::NotFound)
    ));
}

#[sqlx::test]
async fn disabled_accounts_cannot_get_devices_and_other_users_keep_theirs(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    sqlx::query("UPDATE users SET is_disabled = TRUE WHERE id = $1")
        .bind(bob)
        .execute(&s.db)
        .await
        .unwrap();
    let refused = s
        .cloud
        .chat
        .create_device(&NewDevice {
            user_id: bob,
            device_id: None,
            display_name: "x",
            ip: "",
        })
        .await;
    assert!(matches!(refused, Err(Error::Unauthorized)));
    let (_, one) = login(&s, ann, "One").await;
    let (keep, two) = login(&s, ann, "Two").await;
    assert_eq!(
        s.cloud.chat.kill_devices(ann, Some(&keep)).await.unwrap(),
        1
    );
    assert!(
        s.cloud
            .chat
            .authenticate_device(&one)
            .await
            .unwrap()
            .is_none()
    );
    assert!(
        s.cloud
            .chat
            .authenticate_device(&two)
            .await
            .unwrap()
            .is_some()
    );
}

#[sqlx::test]
async fn a_one_time_key_is_never_claimed_twice(db: PgPool) {
    let s = std::sync::Arc::new(setup(db).await);
    let ann = user(&s, "ann").await;
    let (device, _) = login(&s, ann, "Phone").await;
    let keys: Vec<OneTimeKey> = (0..25).map(otk).collect();
    let counts = s
        .cloud
        .chat
        .upload_one_time_keys(ann, &device, &keys)
        .await
        .unwrap();
    assert_eq!(counts["signed_curve25519"], 25);
    let mut tasks = Vec::new();
    for _ in 0..60 {
        let (s, device) = (s.clone(), device.clone());
        tasks.push(tokio::spawn(async move {
            s.cloud
                .chat
                .claim_key(ann, &device, "signed_curve25519")
                .await
                .unwrap()
        }));
    }
    let mut won = Vec::new();
    for task in tasks {
        if let Some(key) = task.await.unwrap() {
            assert!(!key.is_fallback);
            won.push(key.key_id);
        }
    }
    assert_eq!(won.len(), 25);
    assert_eq!(won.iter().collect::<HashSet<_>>().len(), 25);
    assert!(
        s.cloud
            .chat
            .one_time_key_counts(ann, &device)
            .await
            .unwrap()
            .is_empty()
    );
}

#[sqlx::test]
async fn fallback_keys_serve_when_one_time_keys_run_out(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let (device, _) = login(&s, ann, "Phone").await;
    let chat = &s.cloud.chat;
    let fallback: FallbackKey = OneTimeKey {
        algorithm: "signed_curve25519".to_owned(),
        key_id: "FB1".to_owned(),
        key: json!({"key": "fb"}),
    };
    chat.set_fallback_keys(ann, &device, &[fallback])
        .await
        .unwrap();
    chat.upload_one_time_keys(ann, &device, &[otk(1)])
        .await
        .unwrap();
    assert_eq!(
        chat.unused_fallback_algorithms(ann, &device).await.unwrap(),
        vec!["signed_curve25519"]
    );
    let first = chat
        .claim_key(ann, &device, "signed_curve25519")
        .await
        .unwrap()
        .unwrap();
    assert!(!first.is_fallback);
    let second = chat
        .claim_key(ann, &device, "signed_curve25519")
        .await
        .unwrap()
        .unwrap();
    assert!(second.is_fallback && second.key_id == "FB1");
    assert!(
        chat.unused_fallback_algorithms(ann, &device)
            .await
            .unwrap()
            .is_empty()
    );
    assert!(
        chat.claim_key(ann, &device, "signed_curve25519")
            .await
            .unwrap()
            .unwrap()
            .is_fallback
    );
    assert!(
        chat.claim_key(ann, &device, "other_algorithm")
            .await
            .unwrap()
            .is_none()
    );
    let renewed: FallbackKey = OneTimeKey {
        algorithm: "signed_curve25519".to_owned(),
        key_id: "FB2".to_owned(),
        key: json!({"key": "fb2"}),
    };
    chat.set_fallback_keys(ann, &device, &[renewed])
        .await
        .unwrap();
    assert_eq!(
        chat.unused_fallback_algorithms(ann, &device)
            .await
            .unwrap()
            .len(),
        1
    );
}

#[sqlx::test]
async fn one_time_keys_are_capped_per_device(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let (device, _) = login(&s, ann, "Phone").await;
    let keys: Vec<OneTimeKey> = (0..1001).map(otk).collect();
    assert!(matches!(
        s.cloud.chat.upload_one_time_keys(ann, &device, &keys).await,
        Err(Error::Invalid {
            field: "one_time_keys",
            ..
        })
    ));
    let fine: Vec<OneTimeKey> = (0..1000).map(otk).collect();
    s.cloud
        .chat
        .upload_one_time_keys(ann, &device, &fine)
        .await
        .unwrap();
    s.cloud
        .chat
        .upload_one_time_keys(ann, &device, &fine)
        .await
        .unwrap_err();
}

#[sqlx::test]
async fn to_device_messages_queue_per_device_and_die_on_ack(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let (phone, _) = login(&s, bob, "Phone").await;
    let (laptop, _) = login(&s, bob, "Laptop").await;
    let chat = &s.cloud.chat;
    let mut listener = chat.listen().await.unwrap();

    let stored = chat
        .send_to_device(
            &mxid("ann"),
            "m.room_key_request",
            &[
                ToDeviceDelivery {
                    user_id: bob,
                    device_id: None,
                    content: json!({"n": 1}),
                },
                ToDeviceDelivery {
                    user_id: bob,
                    device_id: Some(phone.clone()),
                    content: json!({"n": 2}),
                },
                ToDeviceDelivery {
                    user_id: bob,
                    device_id: Some("GHOST".to_owned()),
                    content: json!({"n": 3}),
                },
                ToDeviceDelivery {
                    user_id: ann,
                    device_id: None,
                    content: json!({"n": 4}),
                },
            ],
        )
        .await
        .unwrap();
    assert_eq!(stored, 3);
    let wake = tokio::time::timeout(Duration::from_secs(5), listener.next())
        .await
        .unwrap()
        .unwrap();
    assert_eq!(wake, Wake::Notice(Notice::ToDevice { user_id: bob }));

    let on_phone = chat.to_device_since(bob, &phone, 0, 100).await.unwrap();
    assert_eq!(
        on_phone
            .iter()
            .map(|m| m.content["n"].as_i64().unwrap())
            .collect::<Vec<_>>(),
        vec![1, 2]
    );
    assert_eq!(on_phone[0].sender, mxid("ann"));
    let on_laptop = chat.to_device_since(bob, &laptop, 0, 100).await.unwrap();
    assert_eq!(on_laptop.len(), 1);
    assert!(
        chat.to_device_since(ann, &phone, 0, 100)
            .await
            .unwrap()
            .is_empty()
    );

    let first = on_phone[0].stream_id;
    assert_eq!(
        chat.to_device_since(bob, &phone, first, 100)
            .await
            .unwrap()
            .len(),
        1
    );
    assert_eq!(chat.ack_to_device(bob, &phone, first).await.unwrap(), 1);
    assert_eq!(
        chat.to_device_since(bob, &phone, 0, 100)
            .await
            .unwrap()
            .len(),
        1
    );
    chat.ack_to_device(bob, &phone, on_phone[1].stream_id)
        .await
        .unwrap();
    assert!(
        chat.to_device_since(bob, &phone, 0, 100)
            .await
            .unwrap()
            .is_empty()
    );
    assert_eq!(
        chat.to_device_since(bob, &laptop, 0, 100)
            .await
            .unwrap()
            .len(),
        1
    );
    assert!(chat.max_to_device_pos().await.unwrap() >= on_phone[1].stream_id);

    let huge = json!({ "blob": "x".repeat(70_000) });
    let refused = chat
        .send_to_device(
            &mxid("ann"),
            "m.dummy",
            &[ToDeviceDelivery {
                user_id: bob,
                device_id: None,
                content: huge,
            }],
        )
        .await;
    assert!(matches!(refused, Err(Error::Invalid { .. })));
    let many: Vec<ToDeviceDelivery> = (0..1001)
        .map(|_| ToDeviceDelivery {
            user_id: bob,
            device_id: None,
            content: json!({}),
        })
        .collect();
    assert!(
        chat.send_to_device(&mxid("ann"), "m.dummy", &many)
            .await
            .is_err()
    );
}

#[sqlx::test]
async fn to_device_stream_ids_stay_ordered_under_concurrent_senders(db: PgPool) {
    let s = std::sync::Arc::new(setup(db).await);
    let bob = user(&s, "bob").await;
    let (phone, _) = login(&s, bob, "Phone").await;
    let mut tasks = Vec::new();
    for sender in 0..8 {
        let (s, phone) = (s.clone(), phone.clone());
        tasks.push(tokio::spawn(async move {
            for round in 0..5 {
                let delivery = ToDeviceDelivery {
                    user_id: bob,
                    device_id: Some(phone.clone()),
                    content: json!({"n": sender * 10 + round}),
                };
                s.cloud
                    .chat
                    .send_to_device("@x:y", "m.dummy", &[delivery])
                    .await
                    .unwrap();
            }
        }));
    }
    for task in tasks {
        task.await.unwrap();
    }
    let all = s
        .cloud
        .chat
        .to_device_since(bob, &phone, 0, 1000)
        .await
        .unwrap();
    assert_eq!(all.len(), 40);
    let ids: HashSet<i64> = all.iter().map(|m| m.stream_id).collect();
    assert_eq!(ids.len(), 40);
}

#[sqlx::test]
async fn device_list_changes_cover_keys_devices_and_cross_signing(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let carol = user(&s, "carol").await;
    let chat = &s.cloud.chat;
    let room = create_room(&s, "r", ("ann", ann)).await;
    change_member(&s, &room, "bob", ("bob", bob), Membership::Join).await;
    let start = chat.max_device_list_pos().await.unwrap();

    let (bob_device, _) = login(&s, bob, "Phone").await;
    let (carol_device, _) = login(&s, carol, "Phone").await;
    chat.upload_device_keys(bob, &bob_device, &json!({"keys": {"a": 1}}))
        .await
        .unwrap();
    let after_upload = chat.max_device_list_pos().await.unwrap();
    chat.upload_device_keys(bob, &bob_device, &json!({"keys": {"a": 1}}))
        .await
        .unwrap();
    assert_eq!(chat.max_device_list_pos().await.unwrap(), after_upload);
    chat.upload_device_keys(carol, &carol_device, &json!({"keys": {"c": 1}}))
        .await
        .unwrap();

    assert_eq!(
        chat.device_list_changes(start, None).await.unwrap(),
        vec![bob, carol]
    );
    assert_eq!(
        chat.device_list_changes_for(ann, start, None)
            .await
            .unwrap(),
        vec![bob]
    );
    assert_eq!(
        chat.device_list_changes_for(carol, start, None)
            .await
            .unwrap(),
        vec![carol]
    );
    assert!(
        chat.device_list_changes(after_upload + 100, None)
            .await
            .unwrap()
            .is_empty()
    );

    let mark = chat.max_device_list_pos().await.unwrap();
    chat.upload_cross_signing_keys(bob, &[("master".to_owned(), json!({"keys": {"m": 1}}))])
        .await
        .unwrap();
    assert_eq!(
        chat.device_list_changes_for(ann, mark, None).await.unwrap(),
        vec![bob]
    );
    let mark = chat.max_device_list_pos().await.unwrap();
    chat.delete_device(bob, &bob_device).await.unwrap();
    assert_eq!(
        chat.device_list_changes_for(ann, mark, None).await.unwrap(),
        vec![bob]
    );
    assert!(chat.device_keys(bob, None).await.unwrap().is_empty());
}

#[sqlx::test]
async fn device_keys_and_cross_signing_round_trip(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let (device, _) = login(&s, ann, "Phone").await;
    let chat = &s.cloud.chat;
    chat.upload_device_keys(
        ann,
        &device,
        &json!({"user_id": "@ann:x", "device_id": device}),
    )
    .await
    .unwrap();
    let found = chat
        .device_keys(ann, Some(std::slice::from_ref(&device)))
        .await
        .unwrap();
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].display_name, "Phone");
    assert!(
        chat.device_keys(ann, Some(&["NOPE".to_owned()]))
            .await
            .unwrap()
            .is_empty()
    );

    chat.upload_cross_signing_keys(
        ann,
        &[
            ("master".to_owned(), json!({"m": 1})),
            ("self_signing".to_owned(), json!({"s": 1})),
        ],
    )
    .await
    .unwrap();
    assert_eq!(chat.cross_signing_keys(ann).await.unwrap().len(), 2);
    assert!(
        chat.upload_cross_signing_keys(ann, &[("other".to_owned(), json!({}))])
            .await
            .is_err()
    );

    let signature = KeySignature {
        target_user_id: ann,
        target_key_id: device.clone(),
        signer_user_id: ann,
        signer_key_id: "ed25519:SELF".to_owned(),
        signature: "sig".to_owned(),
    };
    chat.upload_signatures(ann, std::slice::from_ref(&signature))
        .await
        .unwrap();
    assert_eq!(
        chat.signatures_for(ann).await.unwrap(),
        vec![signature.clone()]
    );
    assert!(matches!(
        chat.upload_signatures(bob, &[signature]).await,
        Err(Error::Forbidden)
    ));
}

#[sqlx::test]
async fn key_backup_keeps_the_better_copy_of_a_session(db: PgPool) {
    let s = setup(db).await;
    let ann = user(&s, "ann").await;
    let bob = user(&s, "bob").await;
    let chat = &s.cloud.chat;
    let version = chat
        .create_backup_version(
            ann,
            "m.megolm_backup.v1.curve25519-aes-sha2",
            &json!({"public_key": "k"}),
        )
        .await
        .unwrap();
    let second = chat
        .create_backup_version(
            ann,
            "m.megolm_backup.v1.curve25519-aes-sha2",
            &json!({"public_key": "k2"}),
        )
        .await
        .unwrap();
    assert!(second > version);
    assert_eq!(
        chat.backup_version(ann, None).await.unwrap().version,
        second
    );
    assert_eq!(
        chat.backup_version(ann, Some(version))
            .await
            .unwrap()
            .auth_data["public_key"],
        "k"
    );
    assert!(matches!(
        chat.backup_version(bob, Some(version)).await,
        Err(Error::NotFound)
    ));

    let key = |index: i64, forwarded: i64, verified: bool, data: &str| BackupKey {
        room_id: "!r:x".to_owned(),
        session_id: "S1".to_owned(),
        first_message_index: index,
        forwarded_count: forwarded,
        is_verified: verified,
        session_data: json!({ "d": data }),
    };
    let put =
        |item: BackupKey| async { chat.put_backup_keys(ann, version, &[item]).await.unwrap() };
    put(key(5, 2, false, "base")).await;
    let current = || async {
        chat.backup_keys(ann, version, Some("!r:x"), Some("S1"))
            .await
            .unwrap()
            .remove(0)
            .session_data["d"]
            .clone()
    };
    put(key(7, 0, false, "worse index")).await;
    assert_eq!(current().await, "base");
    put(key(5, 3, false, "worse forwarded")).await;
    assert_eq!(current().await, "base");
    put(key(5, 1, false, "better forwarded")).await;
    assert_eq!(current().await, "better forwarded");
    put(key(1, 9, false, "better index")).await;
    assert_eq!(current().await, "better index");
    put(key(9, 9, true, "verified")).await;
    assert_eq!(current().await, "verified");
    let status = put(key(0, 0, false, "unverified loses")).await;
    assert_eq!(current().await, "verified");
    assert_eq!(status.count, 1);

    assert!(matches!(
        chat.put_backup_keys(bob, version, &[key(0, 0, true, "x")])
            .await,
        Err(Error::NotFound)
    ));
    let before = chat.backup_version(ann, Some(version)).await.unwrap();
    assert_eq!(before.count, 1);
    assert!(before.etag > 0);
    let cleared = chat
        .delete_backup_keys(ann, version, None, None)
        .await
        .unwrap();
    assert_eq!(cleared.count, 0);
    chat.delete_backup_version(ann, version).await.unwrap();
    assert!(matches!(
        chat.delete_backup_version(ann, version).await,
        Err(Error::NotFound)
    ));
}
