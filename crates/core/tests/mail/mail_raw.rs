use acloud_core::Error;
use sqlx::PgPool;

use crate::support::{inbox, put, user, world};

#[sqlx::test]
async fn raw_returns_the_stored_bytes_of_a_message(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = inbox(&w, ann).await;
    let appended = put(&w, ann, inbox, "stored").await;

    let raw = w.cloud.mail.raw(&appended.blob).await.unwrap();

    assert_eq!(i64::try_from(raw.len()).unwrap(), appended.size);
    assert!(raw.starts_with(b"From: Ann"));
}

#[sqlx::test]
async fn raw_of_an_unknown_blob_is_not_found(db: PgPool) {
    let w = world(db);
    let missing = "0".repeat(64);

    assert!(matches!(
        w.cloud.mail.raw(&missing).await,
        Err(Error::NotFound)
    ));
}
