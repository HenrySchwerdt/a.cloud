use acloud_core::mail::{AppendOptions, Flags, Order, Query, SeqRange, UidRange};
use sqlx::PgPool;

use crate::support::{inbox, put, raw, user, world};

#[sqlx::test]
async fn sequence_numbers_and_uid_ranges_map_to_each_other(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    for n in 0..6 {
        put(&w, ann, inbox, &format!("m{n}")).await;
    }
    w.cloud
        .mail
        .remove_messages(ann, inbox, &[2, 3])
        .await
        .unwrap();
    let mail = &w.cloud.mail;
    let seq = |start, end| SeqRange { start, end };
    assert_eq!(
        mail.uids_for_sequence(ann, inbox, &[seq(1, Some(2))])
            .await
            .unwrap(),
        [1, 4]
    );
    assert_eq!(
        mail.uids_for_sequence(ann, inbox, &[seq(3, None)])
            .await
            .unwrap(),
        [5, 6]
    );
    assert_eq!(
        mail.uids_for_sequence(ann, inbox, &[seq(4, Some(1))])
            .await
            .unwrap(),
        [1, 4, 5, 6]
    );
    assert_eq!(mail.sequence_number(ann, inbox, 5).await.unwrap(), Some(3));
    assert_eq!(mail.sequence_number(ann, inbox, 2).await.unwrap(), None);
    let ranges = [
        UidRange {
            start: 1,
            end: Some(2),
        },
        UidRange::from(5),
    ];
    assert_eq!(
        mail.uids_in_ranges(ann, inbox, &ranges).await.unwrap(),
        [1, 5, 6]
    );
    let fetched = mail
        .fetch_uid_ranges(ann, inbox, &[UidRange::one(4)])
        .await
        .unwrap();
    assert_eq!(fetched.len(), 1);
    assert_eq!(fetched[0].subject, "m3");
}

#[sqlx::test]
async fn search_primitives_cover_flags_dates_text_size_and_paging(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let bills = raw(
        "Quarterly invoice 100%_due",
        "Billing <billing@shop.example>",
        "ann@x.example",
        "please pay",
    );
    let note = raw(
        "Lunch?",
        "Bob <bob@friends.example>",
        "ann@x.example",
        "tomorrow at noon",
    );
    let a = w
        .cloud
        .mail
        .append(
            ann,
            inbox,
            bills,
            AppendOptions {
                internal_date: Some(1_000),
                ..AppendOptions::default()
            },
        )
        .await
        .unwrap();
    let b = w
        .cloud
        .mail
        .append(
            ann,
            inbox,
            note,
            AppendOptions {
                flags: Flags::seen(),
                internal_date: Some(2_000),
            },
        )
        .await
        .unwrap();
    let mail = &w.cloud.mail;
    let find = |query: Query| async move { mail.search_uids(ann, inbox, &query).await.unwrap() };

    assert_eq!(
        find(Query {
            seen: Some(true),
            ..Query::default()
        })
        .await,
        [b.uid]
    );
    assert_eq!(
        find(Query {
            seen: Some(false),
            ..Query::default()
        })
        .await,
        [a.uid]
    );
    assert_eq!(
        find(Query {
            received_since: Some(1_500),
            ..Query::default()
        })
        .await,
        [b.uid]
    );
    assert_eq!(
        find(Query {
            received_before: Some(1_500),
            ..Query::default()
        })
        .await,
        [a.uid]
    );
    assert_eq!(
        find(Query {
            from: Some("BILLING@shop".into()),
            ..Query::default()
        })
        .await,
        [a.uid]
    );
    assert_eq!(
        find(Query {
            to: Some("ann@x".into()),
            ..Query::default()
        })
        .await,
        [a.uid, b.uid]
    );
    assert_eq!(
        find(Query {
            subject: Some("100%_due".into()),
            ..Query::default()
        })
        .await,
        [a.uid]
    );
    assert!(
        find(Query {
            subject: Some("100%x".into()),
            ..Query::default()
        })
        .await
        .is_empty()
    );
    assert_eq!(
        find(Query {
            text: Some("noon".into()),
            ..Query::default()
        })
        .await,
        [b.uid]
    );
    assert_eq!(
        find(Query {
            larger: Some(1),
            smaller: Some(10_000),
            ..Query::default()
        })
        .await
        .len(),
        2
    );
    assert_eq!(
        find(Query {
            uids: Some(vec![UidRange::from(2)]),
            ..Query::default()
        })
        .await,
        [b.uid]
    );
    let newest = mail
        .search(
            ann,
            None,
            &Query {
                order: Order::DateDescending,
                limit: Some(1),
                ..Query::default()
            },
        )
        .await
        .unwrap();
    assert_eq!(newest[0].uid, b.uid);
    let second = mail
        .search(
            ann,
            None,
            &Query {
                order: Order::DateDescending,
                limit: Some(1),
                offset: Some(1),
                ..Query::default()
            },
        )
        .await
        .unwrap();
    assert_eq!(second[0].uid, a.uid);
    assert!(
        mail.search(
            ann,
            None,
            &Query {
                text: Some("x".repeat(500)),
                ..Query::default()
            }
        )
        .await
        .is_err()
    );
}
