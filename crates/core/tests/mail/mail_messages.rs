use acloud_core::mail::{AppendOptions, FlagOp, Flags};
use futures_util::future::join_all;
use sqlx::PgPool;

use crate::support::{inbox, put, simple, user, world};

#[sqlx::test]
async fn uids_are_monotonic_and_never_reused_after_expunge(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let mut uids = Vec::new();
    for n in 0..3 {
        uids.push(put(&w, ann, inbox, &format!("m{n}")).await.uid);
    }
    assert_eq!(uids, [1, 2, 3]);

    w.cloud
        .mail
        .remove_messages(ann, inbox, &[3])
        .await
        .unwrap();
    let next = put(&w, ann, inbox, "after").await;
    assert_eq!(next.uid, 4);
    w.cloud
        .mail
        .remove_messages(ann, inbox, &[1, 2, 4])
        .await
        .unwrap();
    assert_eq!(put(&w, ann, inbox, "last").await.uid, 5);
    let status = w.cloud.mail.mailbox_status(ann, inbox).await.unwrap();
    assert_eq!((status.uidnext, status.exists), (6, 1));
}

#[sqlx::test]
async fn uidvalidity_stays_the_same_while_uids_advance(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let first = put(&w, ann, inbox, "a").await;
    w.cloud
        .mail
        .remove_messages(ann, inbox, &[first.uid])
        .await
        .unwrap();
    let second = put(&w, ann, inbox, "b").await;
    assert_eq!(first.uidvalidity, second.uidvalidity);
    assert_eq!(
        w.cloud.mail.mailbox(ann, inbox).await.unwrap().uidvalidity,
        first.uidvalidity
    );
}

#[sqlx::test]
async fn modseq_is_strictly_increasing_per_mailbox_under_concurrent_writers(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let seed = put(&w, ann, inbox, "seed").await;

    let mut tasks = Vec::new();
    for n in 0..24 {
        let mail = w.cloud.mail.clone();
        tasks.push(tokio::spawn(async move {
            if n % 2 == 0 {
                mail.append(
                    ann,
                    inbox,
                    simple(&format!("c{n}")),
                    AppendOptions::default(),
                )
                .await
                .unwrap()
                .modseq
            } else {
                let flag = Flags {
                    keywords: vec![format!("k{n}")],
                    ..Flags::default()
                };
                mail.store_flags(ann, inbox, &[seed.uid], &FlagOp::Add(flag), None)
                    .await
                    .unwrap()
                    .updated[0]
                    .modseq
            }
        }));
    }
    let mut seen: Vec<i64> = join_all(tasks)
        .await
        .into_iter()
        .map(|r| r.unwrap())
        .collect();
    seen.sort_unstable();
    let before = seen.len();
    seen.dedup();
    assert_eq!(seen.len(), before, "two writers shared a modseq");
    assert!(seen.windows(2).all(|pair| pair[0] < pair[1]));
    let highest = w
        .cloud
        .mail
        .mailbox(ann, inbox)
        .await
        .unwrap()
        .highestmodseq;
    assert_eq!(highest, *seen.last().unwrap());
    let uids = w.cloud.mail.all_uids(ann, inbox).await.unwrap();
    assert_eq!(uids, (1..=13).collect::<Vec<i64>>());
}

#[sqlx::test]
async fn flags_set_add_remove_and_unchanged_stores_do_not_bump_modseq(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let m = put(&w, ann, inbox, "x").await;

    let out = w
        .cloud
        .mail
        .store_flags(ann, inbox, &[m.uid], &FlagOp::Add(Flags::seen()), None)
        .await
        .unwrap();
    assert_eq!(out.updated.len(), 1);
    let again = w
        .cloud
        .mail
        .store_flags(ann, inbox, &[m.uid], &FlagOp::Add(Flags::seen()), None)
        .await
        .unwrap();
    assert!(again.updated.is_empty());
    assert_eq!(again.highestmodseq, out.highestmodseq);

    let kw = Flags {
        flagged: true,
        keywords: vec!["$Forwarded".into(), "$forwarded".into(), "Work".into()],
        ..Flags::default()
    };
    w.cloud
        .mail
        .store_flags(ann, inbox, &[m.uid], &FlagOp::Add(kw.clone()), None)
        .await
        .unwrap();
    let row = &w.cloud.mail.fetch(ann, inbox, &[m.uid]).await.unwrap()[0];
    assert!(row.is_seen && row.is_flagged);
    assert_eq!(row.keywords, ["$forwarded", "work"]);

    w.cloud
        .mail
        .store_flags(ann, inbox, &[m.uid], &FlagOp::Remove(kw), None)
        .await
        .unwrap();
    let row = &w.cloud.mail.fetch(ann, inbox, &[m.uid]).await.unwrap()[0];
    assert!(row.is_seen && !row.is_flagged && row.keywords.is_empty());

    let replace = Flags {
        answered: true,
        ..Flags::default()
    };
    w.cloud
        .mail
        .store_flags(ann, inbox, &[m.uid], &FlagOp::Replace(replace), None)
        .await
        .unwrap();
    let row = &w.cloud.mail.fetch(ann, inbox, &[m.uid]).await.unwrap()[0];
    assert!(!row.is_seen && row.is_answered);

    let bad = Flags {
        keywords: vec!["has space".into()],
        ..Flags::default()
    };
    assert!(
        w.cloud
            .mail
            .store_flags(ann, inbox, &[m.uid], &FlagOp::Add(bad), None)
            .await
            .is_err()
    );
}

#[sqlx::test]
async fn unchangedsince_reports_the_uids_that_changed_in_the_meantime(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let a = put(&w, ann, inbox, "a").await;
    let b = put(&w, ann, inbox, "b").await;
    let known = w
        .cloud
        .mail
        .mailbox(ann, inbox)
        .await
        .unwrap()
        .highestmodseq;

    w.cloud
        .mail
        .store_flags(ann, inbox, &[a.uid], &FlagOp::Add(Flags::seen()), None)
        .await
        .unwrap();

    let out = w
        .cloud
        .mail
        .store_flags(
            ann,
            inbox,
            &[a.uid, b.uid],
            &FlagOp::Add(Flags {
                flagged: true,
                ..Flags::default()
            }),
            Some(known),
        )
        .await
        .unwrap();
    assert_eq!(out.modified, [a.uid]);
    assert_eq!(
        out.updated.iter().map(|u| u.uid).collect::<Vec<_>>(),
        [b.uid]
    );
    let rows = w
        .cloud
        .mail
        .fetch(ann, inbox, &[a.uid, b.uid])
        .await
        .unwrap();
    assert!(!rows[0].is_flagged && rows[1].is_flagged);
}
