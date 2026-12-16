use acloud_core::mail::RecipientOutcome;
use bytes::Bytes;
use sqlx::PgPool;

use crate::support::{blob_bytes, inbox, user, world};

#[sqlx::test]
async fn hostile_headers_are_bounded_and_the_raw_bytes_stay_untouched(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let many: String = (0..5000)
        .map(|n| format!("p{n}@example.com"))
        .collect::<Vec<_>>()
        .join(", ");
    let refs: String = (0..500)
        .map(|n| format!("<r{n}@x>"))
        .collect::<Vec<_>>()
        .join(" ");
    let message = format!(
        "From: \"Evil\u{0}Name\" <evil@example.com>\r\nTo: {many}\r\nSubject: {}\r\nDate: Mon, 01 Jan 1969 00:00:00 +0000\r\n\
         Message-ID: <{}@x>\r\nReferences: {refs}\r\n\r\n{}",
        "S".repeat(100_000),
        "i".repeat(400),
        "body ".repeat(10_000)
    );
    let input = Bytes::from(message);
    let report = w.cloud.mail.deliver(&[ann], input.clone()).await.unwrap();
    assert_eq!(blob_bytes(&w, &report.blob).await, input.to_vec());
    let row = &w
        .cloud
        .mail
        .fetch(ann, inbox(&w, ann).await, &[1])
        .await
        .unwrap()[0];
    assert_eq!(row.subject.chars().count(), 1000);
    assert!(row.to_text.chars().count() <= 4000);
    assert!(row.preview.chars().count() <= 256);
    assert!(row.reference_ids.len() <= 50);
    assert_eq!(row.sent_at, row.received_at);
    assert!(row.rfc_message_id.is_none());
    assert!(!row.from_text.contains('\u{0}'));
}

#[sqlx::test]
async fn dates_from_the_far_future_or_garbage_fall_back_to_the_received_time(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    for (n, date) in [
        "Mon, 01 Jan 9999 00:00:00 +0000",
        "not a date",
        "Mon, 14 Dec 2026 10:00:00 +0000",
    ]
    .iter()
    .enumerate()
    {
        let message = format!("From: a@b.example\r\nSubject: d{n}\r\nDate: {date}\r\n\r\nx");
        w.cloud
            .mail
            .deliver(&[ann], Bytes::from(message))
            .await
            .unwrap();
    }
    let rows = w
        .cloud
        .mail
        .fetch(ann, inbox(&w, ann).await, &[1, 2, 3])
        .await
        .unwrap();
    assert_eq!(rows[0].sent_at, rows[0].received_at);
    assert_eq!(rows[1].sent_at, rows[1].received_at);
    assert_eq!(rows[2].sent_at, 1_797_242_400);
}

#[sqlx::test]
async fn bytes_that_are_not_a_message_are_stored_with_an_empty_summary(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let junk = Bytes::from(vec![0_u8, 159, 146, 150, 0, 1, 2]);
    let report = w.cloud.mail.deliver(&[ann], junk.clone()).await.unwrap();
    assert!(matches!(
        report.recipients[0].1,
        RecipientOutcome::Delivered(_)
    ));
    assert_eq!(blob_bytes(&w, &report.blob).await, junk.to_vec());
    let row = &w
        .cloud
        .mail
        .fetch(ann, inbox(&w, ann).await, &[1])
        .await
        .unwrap()[0];
    assert!(row.subject.is_empty() && row.from_text.is_empty());
}
