use acloud_core::Cloud;
use acloud_core::mail::NewQueued;
use sqlx::PgPool;

use crate::support::{simple, user, world};

#[sqlx::test(migrations = "./migrations")]
async fn sending_counts_survive_a_restart_and_start_over_after_the_window(db: PgPool) {
    let w = world(db.clone());
    assert_eq!(w.cloud.mail.rate_count("msg:1", 3600).await.unwrap(), 0);
    assert_eq!(w.cloud.mail.rate_add("msg:1", 2, 3600).await.unwrap(), 2);
    assert_eq!(w.cloud.mail.rate_add("msg:1", 3, 3600).await.unwrap(), 5);
    let directory = tempfile::tempdir().unwrap();
    let restarted = Cloud::with_pool(db.clone(), directory.path()).unwrap();
    assert_eq!(restarted.mail.rate_count("msg:1", 3600).await.unwrap(), 5);
    assert_eq!(restarted.mail.rate_count("msg:2", 3600).await.unwrap(), 0);
    sqlx::query("UPDATE mail_rates SET window_start = window_start - 7200")
        .execute(&db)
        .await
        .unwrap();
    assert_eq!(restarted.mail.rate_count("msg:1", 3600).await.unwrap(), 0);
    assert_eq!(restarted.mail.rate_add("msg:1", 1, 3600).await.unwrap(), 1);
}

#[sqlx::test(migrations = "./migrations")]
async fn queue_statistics_count_open_deferred_due_and_unreported_failures(db: PgPool) {
    let w = world(db.clone());
    let owner = user(&w, "owner").await;
    let empty = w.cloud.mail.queue_stats().await.unwrap();
    assert_eq!((empty.open, empty.oldest_open_seconds), (0, 0));
    let new = |to: &str| NewQueued {
        user_id: Some(owner),
        envelope_from: "ann@sender.example".into(),
        recipients: vec![to.to_owned()],
        raw: simple("stats"),
        dsn_needed: true,
    };
    let first = w.cloud.mail.enqueue(new("a@far.example")).await.unwrap();
    let second = w.cloud.mail.enqueue(new("b@far.example")).await.unwrap();
    assert_eq!(w.cloud.mail.claim_due(10).await.unwrap().len(), 2);
    let stats = w.cloud.mail.queue_stats().await.unwrap();
    assert_eq!((stats.open, stats.deferred, stats.due), (2, 2, 0));
    w.cloud
        .mail
        .mark_permanent_failure(first, "a@far.example", "no such user")
        .await
        .unwrap();
    w.cloud
        .mail
        .mark_delivered(second, "b@far.example")
        .await
        .unwrap();
    let stats = w.cloud.mail.queue_stats().await.unwrap();
    assert_eq!((stats.open, stats.failed_unnotified), (0, 1));
    w.cloud.mail.claim_dsn_due(10).await.unwrap();
    assert_eq!(
        w.cloud.mail.queue_stats().await.unwrap().failed_unnotified,
        0
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn a_retired_dkim_key_is_listed_until_its_overlap_ends(db: PgPool) {
    let w = world(db.clone());
    let domain = w.cloud.mail.add_domain("here.example").await.unwrap();
    w.cloud
        .mail
        .retire_dkim(domain.id, "s1", "AAAA")
        .await
        .unwrap();
    let listed = w.cloud.mail.retired_dkim(domain.id).await.unwrap();
    assert_eq!(listed.len(), 1);
    assert_eq!(
        listed[0].delete_after - listed[0].retired_at,
        acloud_core::mail::DKIM_OVERLAP_SECONDS
    );
    assert!(w.cloud.mail.retire_dkim(domain.id, "s2", "").await.is_err());
    sqlx::query("UPDATE mail_dkim_retired SET delete_after = 0")
        .execute(&db)
        .await
        .unwrap();
    assert!(
        w.cloud
            .mail
            .retired_dkim(domain.id)
            .await
            .unwrap()
            .is_empty()
    );
    assert_eq!(w.cloud.mail.purge_retired_dkim().await.unwrap(), 1);
}

#[sqlx::test(migrations = "./migrations")]
async fn a_released_failure_notice_is_claimed_again(db: PgPool) {
    let w = world(db);
    let owner = user(&w, "owner").await;
    let id = w
        .cloud
        .mail
        .enqueue(NewQueued {
            user_id: Some(owner),
            envelope_from: "ann@sender.example".into(),
            recipients: vec!["a@far.example".into()],
            raw: simple("release"),
            dsn_needed: true,
        })
        .await
        .unwrap();
    w.cloud.mail.claim_due(10).await.unwrap();
    w.cloud
        .mail
        .mark_permanent_failure(id, "a@far.example", "no such user")
        .await
        .unwrap();
    assert_eq!(w.cloud.mail.claim_dsn_due(10).await.unwrap().len(), 1);
    assert!(w.cloud.mail.claim_dsn_due(10).await.unwrap().is_empty());
    w.cloud.mail.release_dsn(id).await.unwrap();
    assert_eq!(w.cloud.mail.claim_dsn_due(10).await.unwrap().len(), 1);
}
