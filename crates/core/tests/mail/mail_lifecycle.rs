use acloud_core::backup::AppKey;
use acloud_core::mail::{AddressKind, NewQueued, Role};
use sqlx::PgPool;

use crate::support::{World, inbox, simple, user, world};

async fn admin(w: &World) {
    sqlx::query(
        "INSERT INTO users (username, display_name, password, is_admin, created_at) VALUES ('root', 'root', 'x', TRUE, 0)",
    )
    .execute(&w.db)
    .await
    .unwrap();
}

async fn rows(w: &World, table: &str) -> i64 {
    sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
        .fetch_one(&w.db)
        .await
        .unwrap()
}

#[sqlx::test]
async fn deleting_a_user_removes_all_of_their_mail_and_frees_the_blobs(db: PgPool) {
    let w = world(db);
    admin(&w).await;
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let domain = w.cloud.mail.add_domain("example.com").await.unwrap();
    w.cloud
        .mail
        .add_address(domain.id, "ann", ann, AddressKind::Primary)
        .await
        .unwrap();
    w.cloud.mail.create_mailbox(ann, "Work/Deep").await.unwrap();
    let report = w.cloud.mail.deliver(&[ann], simple("one")).await.unwrap();
    let kept = w.cloud.mail.deliver(&[bob], simple("two")).await.unwrap();
    let inbox_id = inbox(&w, ann).await;
    let sent = w
        .cloud
        .mail
        .mailbox_by_role(ann, Role::Sent)
        .await
        .unwrap()
        .id;
    w.cloud
        .mail
        .copy_messages(ann, inbox_id, &[1], sent)
        .await
        .unwrap();
    w.cloud
        .mail
        .remove_messages(ann, inbox_id, &[1])
        .await
        .unwrap();
    w.cloud
        .mail
        .enqueue(NewQueued {
            user_id: Some(ann),
            envelope_from: "ann@example.com".into(),
            recipients: vec!["x@far.example".into()],
            raw: simple("queued"),
            dsn_needed: true,
        })
        .await
        .unwrap();

    w.cloud.users.delete(ann).await.unwrap();

    for table in [
        "mail_addresses",
        "mail_mailboxes",
        "mail_threads",
        "mail_thread_ids",
        "mail_messages",
        "mail_queue",
    ] {
        let own: i64 =
            sqlx::query_scalar(&format!("SELECT count(*) FROM {table} WHERE user_id = $1"))
                .bind(ann)
                .fetch_one(&w.db)
                .await
                .unwrap();
        assert_eq!(own, 0, "{table}");
    }
    assert_eq!(rows(&w, "mail_expunged").await, 0);
    assert_eq!(rows(&w, "mail_queue_recipients").await, 0);
    assert_eq!(rows(&w, "mail_domains").await, 1);
    assert_eq!(rows(&w, "mail_messages").await, 1);
    assert_eq!(rows(&w, "mail_mailbox_messages").await, 1);
    let dead: Vec<String> = sqlx::query_scalar("SELECT blob FROM dead_blobs")
        .fetch_all(&w.db)
        .await
        .unwrap();
    assert!(dead.contains(&report.blob));
    assert!(!dead.is_empty());
    assert!(w.cloud.mail.mailboxes(bob).await.is_ok());
    assert_eq!(
        w.cloud
            .mail
            .all_uids(bob, inbox(&w, bob).await)
            .await
            .unwrap(),
        [1]
    );
    assert_eq!(kept.recipients.len(), 1);
}

#[sqlx::test]
async fn the_sweeper_keeps_blobs_of_live_mail_and_collects_them_after_the_last_reference(
    db: PgPool,
) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let report = w
        .cloud
        .mail
        .deliver(&[ann], simple("sweep me"))
        .await
        .unwrap();
    let path = w.cloud.files.blobs().path(&report.blob).unwrap();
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
    assert!(
        path.exists(),
        "the sweeper removed the blob of a stored message"
    );

    w.cloud
        .mail
        .remove_messages(ann, inbox(&w, ann).await, &[1])
        .await
        .unwrap();
    sqlx::query("UPDATE dead_blobs SET dead_since = 0")
        .execute(&w.db)
        .await
        .unwrap();
    w.cloud.files.sweep_blobs().await.unwrap();
    assert!(!path.exists());
}

#[sqlx::test]
async fn backups_dump_every_mail_table_and_its_message_files(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    w.cloud.mail.add_domain("example.com").await.unwrap();
    w.cloud
        .mail
        .deliver(&[ann], simple("backed up"))
        .await
        .unwrap();
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("backup");
    let key = AppKey {
        value: "base64:test-key-for-the-mail-tests",
        from_environment: true,
    };
    let manifest = w.cloud.backups.create(&target, key).await.unwrap();
    for table in [
        "mail_domains",
        "mail_mailboxes",
        "mail_messages",
        "mail_mailbox_messages",
        "mail_threads",
        "mail_queue",
    ] {
        assert!(
            manifest.tables.iter().any(|entry| entry.name == table),
            "{table}"
        );
    }
    let messages = manifest
        .tables
        .iter()
        .find(|t| t.name == "mail_messages")
        .unwrap();
    assert_eq!(messages.rows, 1);
    assert_eq!(manifest.blob_count, 1);
}

#[sqlx::test]
async fn orphaned_messages_are_swept_up(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    w.cloud
        .mail
        .deliver(&[ann], simple("orphan"))
        .await
        .unwrap();
    sqlx::query("DELETE FROM mail_mailbox_messages")
        .execute(&w.db)
        .await
        .unwrap();
    assert_eq!(rows(&w, "mail_messages").await, 1);
    assert_eq!(w.cloud.mail.purge_orphans().await.unwrap(), 1);
    assert_eq!(rows(&w, "mail_messages").await, 0);
}
