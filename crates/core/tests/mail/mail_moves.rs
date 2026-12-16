use acloud_core::mail::{AppendOptions, FlagOp, Flags, Query};
use sqlx::PgPool;

use crate::support::{count_blob_files, inbox, put, simple, user, world};

#[sqlx::test]
async fn move_keeps_the_message_once_in_the_blob_store_and_the_database(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let archive = w
        .cloud
        .mail
        .mailbox_by_role(ann, acloud_core::mail::Role::Archive)
        .await
        .unwrap()
        .id;
    let m = put(&w, ann, inbox, "keep me").await;
    let blobs = count_blob_files(&w);

    let moved = w
        .cloud
        .mail
        .move_messages(ann, inbox, &[m.uid], archive)
        .await
        .unwrap();
    assert_eq!(moved.pairs, [(m.uid, 1)]);
    assert!(moved.source_modseq.is_some());
    assert_eq!(count_blob_files(&w), blobs);
    let rows: i64 = sqlx::query_scalar("SELECT count(*) FROM mail_messages")
        .fetch_one(&w.db)
        .await
        .unwrap();
    assert_eq!(rows, 1);
    assert!(w.cloud.mail.all_uids(ann, inbox).await.unwrap().is_empty());
    let in_archive = w.cloud.mail.fetch(ann, archive, &[1]).await.unwrap();
    assert_eq!(in_archive[0].message_id, m.message_id);
    assert_eq!(in_archive[0].blob, m.blob);

    let changes = w.cloud.mail.changes_since(ann, inbox, 0).await.unwrap();
    assert_eq!(changes.expunged.len(), 1);
    assert_eq!(changes.expunged[0].uid, m.uid);
}

#[sqlx::test]
async fn copy_shares_the_message_and_the_message_dies_with_its_last_mailbox_entry(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let sent = w
        .cloud
        .mail
        .mailbox_by_role(ann, acloud_core::mail::Role::Sent)
        .await
        .unwrap()
        .id;
    let a = put(&w, ann, inbox, "a").await;
    let b = put(&w, ann, inbox, "b").await;
    w.cloud
        .mail
        .store_flags(ann, inbox, &[a.uid], &FlagOp::Add(Flags::seen()), None)
        .await
        .unwrap();

    let copy = w
        .cloud
        .mail
        .copy_messages(ann, inbox, &[b.uid, a.uid, 99], sent)
        .await
        .unwrap();
    assert_eq!(copy.pairs, [(1, 1), (2, 2)]);
    let copied = w.cloud.mail.fetch(ann, sent, &[1, 2]).await.unwrap();
    assert!(copied[0].is_seen && !copied[1].is_seen);
    let same_box = w
        .cloud
        .mail
        .copy_messages(ann, inbox, &[a.uid], inbox)
        .await
        .unwrap();
    assert_eq!(same_box.pairs, [(1, 3)]);
    assert!(
        w.cloud
            .mail
            .move_messages(ann, inbox, &[a.uid], inbox)
            .await
            .is_err()
    );

    let rows = || async {
        sqlx::query_scalar::<_, i64>("SELECT count(*) FROM mail_messages")
            .fetch_one(&w.db)
            .await
            .unwrap()
    };
    assert_eq!(rows().await, 2);
    w.cloud
        .mail
        .remove_messages(ann, inbox, &[1, 2, 3])
        .await
        .unwrap();
    assert_eq!(rows().await, 2);
    w.cloud
        .mail
        .remove_messages(ann, sent, &[1, 2])
        .await
        .unwrap();
    assert_eq!(rows().await, 0);
}

#[sqlx::test]
async fn expunge_removes_only_deleted_messages_and_feeds_changes_since(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    for n in 0..4 {
        put(&w, ann, inbox, &format!("m{n}")).await;
    }
    let deleted = Flags {
        deleted: true,
        ..Flags::default()
    };
    w.cloud
        .mail
        .store_flags(ann, inbox, &[2, 3], &FlagOp::Add(deleted), None)
        .await
        .unwrap();
    let checkpoint = w
        .cloud
        .mail
        .mailbox(ann, inbox)
        .await
        .unwrap()
        .highestmodseq;

    let scoped = w
        .cloud
        .mail
        .expunge(ann, inbox, Some(&[3, 4]))
        .await
        .unwrap();
    assert_eq!(scoped.uids, [3]);
    let rest = w.cloud.mail.expunge(ann, inbox, None).await.unwrap();
    assert_eq!(rest.uids, [2]);
    assert!(rest.modseq > scoped.modseq);
    assert!(
        w.cloud
            .mail
            .expunge(ann, inbox, None)
            .await
            .unwrap()
            .uids
            .is_empty()
    );
    assert_eq!(w.cloud.mail.all_uids(ann, inbox).await.unwrap(), [1, 4]);

    let changes = w
        .cloud
        .mail
        .changes_since(ann, inbox, checkpoint)
        .await
        .unwrap();
    let gone: Vec<i64> = changes.expunged.iter().map(|e| e.uid).collect();
    assert_eq!(gone, [3, 2]);
    assert!(changes.changed.is_empty());
    assert_eq!(changes.highestmodseq, rest.modseq);

    let everything = w.cloud.mail.changes_since(ann, inbox, 0).await.unwrap();
    assert_eq!(everything.changed.len(), 2);
    assert_eq!(everything.expunged.len(), 2);
}

#[sqlx::test]
async fn changes_since_reports_flag_changes_and_new_messages_with_their_modseq(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let a = put(&w, ann, inbox, "a").await;
    let mark = w
        .cloud
        .mail
        .mailbox(ann, inbox)
        .await
        .unwrap()
        .highestmodseq;
    let b = put(&w, ann, inbox, "b").await;
    w.cloud
        .mail
        .store_flags(ann, inbox, &[a.uid], &FlagOp::Add(Flags::seen()), None)
        .await
        .unwrap();
    let changes = w.cloud.mail.changes_since(ann, inbox, mark).await.unwrap();
    let uids: Vec<i64> = changes.changed.iter().map(|c| c.uid).collect();
    assert_eq!(uids, [b.uid, a.uid]);
    assert!(changes.changed[0].created_modseq > mark);
    assert!(changes.changed[1].created_modseq <= mark && changes.changed[1].modseq > mark);
    assert!(changes.changed[0].modseq < changes.changed[1].modseq);
}

#[sqlx::test]
async fn one_user_cannot_touch_the_mailbox_of_another(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let inbox = inbox(&w, ann).await;
    put(&w, ann, inbox, "private").await;
    let bobs = crate::support::inbox(&w, bob).await;
    assert!(w.cloud.mail.fetch(bob, inbox, &[1]).await.is_err());
    assert!(
        w.cloud
            .mail
            .append(bob, inbox, simple("x"), AppendOptions::default())
            .await
            .is_err()
    );
    assert!(w.cloud.mail.expunge(bob, inbox, None).await.is_err());
    assert!(w.cloud.mail.changes_since(bob, inbox, 0).await.is_err());
    assert!(
        w.cloud
            .mail
            .copy_messages(bob, inbox, &[1], bobs)
            .await
            .is_err()
    );
    assert!(
        w.cloud
            .mail
            .search(bob, Some(inbox), &Query::default())
            .await
            .is_err()
    );
    assert!(
        w.cloud
            .mail
            .search(bob, None, &Query::default())
            .await
            .unwrap()
            .is_empty()
    );
}
