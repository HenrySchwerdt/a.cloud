use std::time::Duration;

use acloud_core::mail::MailListener;
use sqlx::PgPool;

use crate::support::{inbox, simple, user, world};

#[sqlx::test]
async fn a_listener_hears_about_commits_with_user_mailbox_and_modseq(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let mut listener = MailListener::connect(&w.db).await.unwrap();
    assert!(
        listener
            .recv_within(Duration::from_millis(300))
            .await
            .unwrap()
            .is_none()
    );

    let appended = w
        .cloud
        .mail
        .append(ann, inbox, simple("ping"), Default::default())
        .await
        .unwrap();
    let change = tokio::time::timeout(Duration::from_secs(5), listener.recv())
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        (change.user_id, change.mailbox_id, change.modseq),
        (ann, inbox, appended.modseq)
    );

    w.cloud
        .mail
        .store_flags(
            ann,
            inbox,
            &[1],
            &acloud_core::mail::FlagOp::Add(acloud_core::mail::Flags::seen()),
            None,
        )
        .await
        .unwrap();
    let flagged = tokio::time::timeout(Duration::from_secs(5), listener.recv())
        .await
        .unwrap()
        .unwrap();
    assert!(flagged.modseq > change.modseq);
    w.cloud
        .mail
        .remove_messages(ann, inbox, &[1])
        .await
        .unwrap();
    let gone = tokio::time::timeout(Duration::from_secs(5), listener.recv())
        .await
        .unwrap()
        .unwrap();
    assert!(gone.modseq > flagged.modseq);
}

#[sqlx::test]
async fn nothing_is_announced_when_the_transaction_rolls_back_or_changes_nothing(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    crate::support::put(&w, ann, inbox, "a").await;
    let mut listener = MailListener::connect(&w.db).await.unwrap();
    let seen = acloud_core::mail::FlagOp::Add(acloud_core::mail::Flags::seen());
    w.cloud
        .mail
        .store_flags(ann, inbox, &[1], &seen, None)
        .await
        .unwrap();
    assert!(
        tokio::time::timeout(Duration::from_secs(5), listener.recv())
            .await
            .is_ok()
    );
    w.cloud
        .mail
        .store_flags(ann, inbox, &[1], &seen, None)
        .await
        .unwrap();
    w.cloud
        .mail
        .store_flags(ann, inbox, &[500], &seen, None)
        .await
        .unwrap();
    tokio::time::sleep(Duration::from_millis(300)).await;
    assert!(
        listener
            .recv_within(Duration::from_millis(300))
            .await
            .unwrap()
            .is_none()
    );
}
