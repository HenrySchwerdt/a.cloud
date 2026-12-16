use std::collections::HashSet;

use acloud_core::mail::{NewQueued, QUEUE_LIFETIME_SECONDS};
use acloud_core::secret::unix_now;
use bytes::Bytes;
use futures_util::future::join_all;
use sqlx::{Connection, PgPool};

use crate::support::{World, simple, user, world};

fn outgoing(user_id: Option<i64>, to: &[&str]) -> NewQueued {
    NewQueued {
        user_id,
        envelope_from: "Ann@Sender.Example".into(),
        recipients: to.iter().map(|s| (*s).to_owned()).collect(),
        raw: simple("out"),
        dsn_needed: true,
    }
}

async fn make_due(w: &World) {
    sqlx::query("UPDATE mail_queue SET next_attempt_at = 0 WHERE finished_at IS NULL")
        .execute(&w.db)
        .await
        .unwrap();
}

#[sqlx::test]
async fn enqueue_validates_stores_the_blob_and_sets_the_five_day_expiry(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let before = unix_now();
    let id = w
        .cloud
        .mail
        .enqueue(outgoing(
            Some(ann),
            &["Bob@Far.Example", "bob@far.example", "cy@far.example"],
        ))
        .await
        .unwrap();
    let item = w.cloud.mail.queue_item(id).await.unwrap();
    assert_eq!(item.envelope_from, "ann@sender.example");
    assert_eq!(item.recipients.len(), 2);
    assert!(item.recipients.iter().all(|r| r.status == "pending"));
    assert!(
        item.expires_at - item.created_at == QUEUE_LIFETIME_SECONDS && item.created_at >= before
    );
    assert_eq!(QUEUE_LIFETIME_SECONDS, 5 * 86_400);
    assert!(w.cloud.files.blobs().path(&item.blob).unwrap().exists());

    assert!(w.cloud.mail.enqueue(outgoing(None, &[])).await.is_err());
    assert!(
        w.cloud
            .mail
            .enqueue(outgoing(None, &["bad\u{0}@x.example"]))
            .await
            .is_err()
    );
    let mut null_sender = outgoing(None, &["bob@far.example"]);
    null_sender.envelope_from = String::new();
    assert!(w.cloud.mail.enqueue(null_sender).await.is_ok());
}

#[sqlx::test]
async fn claiming_leases_the_item_with_backoff_and_counts_attempts(db: PgPool) {
    let w = world(db);
    let id = w
        .cloud
        .mail
        .enqueue(outgoing(None, &["bob@far.example"]))
        .await
        .unwrap();
    let first = w.cloud.mail.claim_due(10).await.unwrap();
    assert_eq!(first.len(), 1);
    assert_eq!((first[0].id, first[0].attempts), (id, 1));
    assert_eq!(first[0].recipients.len(), 1);
    assert!(first[0].next_attempt_at >= unix_now() + 299);
    assert!(w.cloud.mail.claim_due(10).await.unwrap().is_empty());

    make_due(&w).await;
    let second = w.cloud.mail.claim_due(10).await.unwrap();
    assert_eq!(second[0].attempts, 2);
    assert!(second[0].next_attempt_at >= unix_now() + 899);
}

#[sqlx::test]
async fn parallel_claims_never_hand_the_same_item_twice(db: PgPool) {
    let w = world(db);
    let mut expected = HashSet::new();
    for n in 0..40 {
        expected.insert(
            w.cloud
                .mail
                .enqueue(outgoing(None, &[&format!("r{n}@far.example")]))
                .await
                .unwrap(),
        );
    }
    let tasks: Vec<_> = (0..8)
        .map(|_| {
            let mail = w.cloud.mail.clone();
            tokio::spawn(async move {
                let mut mine = Vec::new();
                loop {
                    let batch = mail.claim_due(3).await.unwrap();
                    if batch.is_empty() {
                        return mine;
                    }
                    mine.extend(batch.into_iter().map(|item| item.id));
                }
            })
        })
        .collect();
    let mut all = Vec::new();
    for claimed in join_all(tasks).await {
        all.extend(claimed.unwrap());
    }
    assert_eq!(all.len(), expected.len());
    assert_eq!(all.into_iter().collect::<HashSet<_>>(), expected);
}

#[sqlx::test]
async fn an_item_locked_by_another_connection_is_skipped_not_waited_for(db: PgPool) {
    let w = world(db);
    let first = w
        .cloud
        .mail
        .enqueue(outgoing(None, &["a@far.example"]))
        .await
        .unwrap();
    let second = w
        .cloud
        .mail
        .enqueue(outgoing(None, &["b@far.example"]))
        .await
        .unwrap();

    let mut replica = w.db.acquire().await.unwrap();
    let mut tx = replica.begin().await.unwrap();
    let held: Vec<i64> = sqlx::query_scalar(
        "SELECT id FROM mail_queue WHERE finished_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED",
    )
    .fetch_all(&mut *tx)
    .await
    .unwrap();
    assert_eq!(held, [first]);

    let claimed = w.cloud.mail.claim_due(10).await.unwrap();
    assert_eq!(claimed.iter().map(|c| c.id).collect::<Vec<_>>(), [second]);
    tx.rollback().await.unwrap();
    let later = w.cloud.mail.claim_due(10).await.unwrap();
    assert_eq!(later.iter().map(|c| c.id).collect::<Vec<_>>(), [first]);
}

#[sqlx::test]
async fn recipients_are_settled_one_by_one_and_the_item_finishes_when_none_is_open(db: PgPool) {
    let w = world(db);
    let id = w
        .cloud
        .mail
        .enqueue(outgoing(
            None,
            &["a@far.example", "b@far.example", "c@far.example"],
        ))
        .await
        .unwrap();
    w.cloud.mail.claim_due(1).await.unwrap();
    assert!(
        !w.cloud
            .mail
            .mark_delivered(id, "a@far.example")
            .await
            .unwrap()
    );
    assert!(
        !w.cloud
            .mail
            .mark_temp_failure(id, "b@far.example", "451 try later\r\nlater")
            .await
            .unwrap()
    );
    assert!(
        w.cloud
            .mail
            .mark_delivered(id, "a@far.example")
            .await
            .is_err()
    );
    assert!(
        !w.cloud
            .mail
            .mark_permanent_failure(id, "c@far.example", "550 no such user")
            .await
            .unwrap()
    );
    let open = w.cloud.mail.queue_item(id).await.unwrap();
    assert!(open.finished_at.is_none());
    let states: Vec<(&str, &str)> = open
        .recipients
        .iter()
        .map(|r| (r.address.as_str(), r.status.as_str()))
        .collect();
    assert_eq!(
        states,
        [
            ("a@far.example", "delivered"),
            ("b@far.example", "deferred"),
            ("c@far.example", "failed")
        ]
    );
    assert_eq!(open.recipients[1].last_error, "451 try later later");

    make_due(&w).await;
    let retry = w.cloud.mail.claim_due(1).await.unwrap();
    assert_eq!(retry[0].recipients.len(), 1);
    assert_eq!(retry[0].recipients[0].address, "b@far.example");
    assert!(
        w.cloud
            .mail
            .mark_delivered(id, "b@far.example")
            .await
            .unwrap()
    );
    let done = w.cloud.mail.queue_item(id).await.unwrap();
    assert!(done.finished_at.is_some());
    make_due(&w).await;
    assert!(w.cloud.mail.claim_due(10).await.unwrap().is_empty());
}

#[sqlx::test]
async fn items_older_than_five_days_fail_their_open_recipients_and_ask_for_a_dsn_once(db: PgPool) {
    let w = world(db);
    let id = w
        .cloud
        .mail
        .enqueue(outgoing(None, &["a@far.example", "b@far.example"]))
        .await
        .unwrap();
    w.cloud.mail.claim_due(1).await.unwrap();
    w.cloud
        .mail
        .mark_delivered(id, "a@far.example")
        .await
        .unwrap();
    sqlx::query("UPDATE mail_queue SET expires_at = $2, next_attempt_at = 0 WHERE id = $1")
        .bind(id)
        .bind(unix_now() - 1)
        .execute(&w.db)
        .await
        .unwrap();

    assert!(w.cloud.mail.claim_due(10).await.unwrap().is_empty());
    let expired = w.cloud.mail.queue_item(id).await.unwrap();
    assert!(expired.finished_at.is_some());
    assert_eq!(expired.recipients[1].status, "failed");
    assert_eq!(expired.recipients[1].last_error, "expired in the queue");

    let dsn = w.cloud.mail.claim_dsn_due(10).await.unwrap();
    assert_eq!(dsn.len(), 1);
    assert_eq!(dsn[0].id, id);
    assert!(w.cloud.mail.claim_dsn_due(10).await.unwrap().is_empty());
}

#[sqlx::test]
async fn no_dsn_is_due_when_everything_was_delivered_or_none_was_wanted(db: PgPool) {
    let w = world(db);
    let ok = w
        .cloud
        .mail
        .enqueue(outgoing(None, &["a@far.example"]))
        .await
        .unwrap();
    let mut quiet = outgoing(None, &["b@far.example"]);
    quiet.dsn_needed = false;
    let silent = w.cloud.mail.enqueue(quiet).await.unwrap();
    w.cloud
        .mail
        .mark_delivered(ok, "a@far.example")
        .await
        .unwrap();
    w.cloud
        .mail
        .mark_permanent_failure(silent, "b@far.example", "550")
        .await
        .unwrap();
    assert!(w.cloud.mail.claim_dsn_due(10).await.unwrap().is_empty());

    let removed = w.cloud.mail.purge_finished(unix_now() + 1).await.unwrap();
    assert_eq!(removed, 2);
}

#[sqlx::test]
async fn the_queue_keeps_its_blob_alive_for_the_sweeper_and_frees_it_afterwards(db: PgPool) {
    let w = world(db);
    let id = w
        .cloud
        .mail
        .enqueue(outgoing(None, &["a@far.example"]))
        .await
        .unwrap();
    let item = w.cloud.mail.queue_item(id).await.unwrap();
    let path = w.cloud.files.blobs().path(&item.blob).unwrap();
    sqlx::query("UPDATE dead_blobs SET dead_since = 0")
        .execute(&w.db)
        .await
        .unwrap();
    std::fs::File::options()
        .write(true)
        .open(&path)
        .unwrap()
        .set_modified(std::time::SystemTime::now() - std::time::Duration::from_secs(7200))
        .unwrap();
    w.cloud.files.sweep_blobs().await.unwrap();
    assert!(path.exists());

    w.cloud
        .mail
        .mark_delivered(id, "a@far.example")
        .await
        .unwrap();
    w.cloud.mail.purge_finished(unix_now() + 1).await.unwrap();
    w.cloud.files.sweep_blobs().await.unwrap();
    assert!(!path.exists());
    let _ = Bytes::new();
}
