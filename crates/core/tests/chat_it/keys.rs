use std::collections::HashSet;
use std::time::Duration;

use acloud_core::Error;
use acloud_core::chat::{FallbackKey, NewDevice, Notice, OneTimeKey, ToDeviceDelivery, Wake};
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
