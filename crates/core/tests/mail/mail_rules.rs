use acloud_core::Error;
use acloud_core::mail::{AddressKind, NewRule, Query, Vacation};
use bytes::Bytes;
use sqlx::PgPool;

use crate::support::{inbox, user, world};

fn message(from: &str, to: &str, subject: &str, extra: &str) -> Bytes {
    Bytes::from(format!(
        "From: {from}\r\nTo: {to}\r\nSubject: {subject}\r\nMessage-ID: <{subject}@x.example>\r\n{extra}Date: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\nbody\r\n"
    ))
}

fn rule(field: &str, contains: &str, action: &str, target: Option<i64>) -> NewRule {
    NewRule {
        field: field.to_owned(),
        contains: contains.to_owned(),
        action: action.to_owned(),
        target_id: target,
        is_enabled: true,
    }
}

#[sqlx::test]
async fn rules_move_mark_and_star_at_delivery(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let mail = &w.cloud.mail;
    let bills = mail.create_mailbox(ann, "Bills").await.unwrap();
    mail.add_rule(ann, &rule("subject", "invoice", "move", Some(bills.id)))
        .await
        .unwrap();
    mail.add_rule(ann, &rule("from", "boss@", "star", None))
        .await
        .unwrap();
    mail.add_rule(ann, &rule("subject", "newsletter", "read", None))
        .await
        .unwrap();
    for (from, subject) in [
        ("x@far.example", "Invoice 7"),
        ("Boss <boss@here.example>", "Hello"),
        ("n@far.example", "Newsletter 3"),
    ] {
        mail.deliver(&[ann], message(from, "ann@here.example", subject, ""))
            .await
            .unwrap();
    }
    let moved = mail
        .search(ann, Some(bills.id), &Query::default())
        .await
        .unwrap();
    assert_eq!(moved.len(), 1);
    assert_eq!(moved[0].subject, "Invoice 7");
    let box_id = inbox(&w, ann).await;
    let rest = mail
        .search(ann, Some(box_id), &Query::default())
        .await
        .unwrap();
    assert_eq!(rest.len(), 2);
    assert!(
        rest.iter()
            .find(|m| m.subject == "Hello")
            .unwrap()
            .is_flagged
    );
    assert!(
        rest.iter()
            .find(|m| m.subject == "Newsletter 3")
            .unwrap()
            .is_seen
    );
    assert!(!rest.iter().find(|m| m.subject == "Hello").unwrap().is_seen);
}

#[sqlx::test]
async fn a_person_cannot_use_or_change_the_rules_or_folders_of_another(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let mail = &w.cloud.mail;
    let theirs = mail.create_mailbox(bob, "Private").await.unwrap();
    assert!(matches!(
        mail.add_rule(ann, &rule("from", "x", "move", Some(theirs.id)))
            .await,
        Err(Error::NotFound)
    ));
    let mine = mail
        .add_rule(ann, &rule("from", "x", "read", None))
        .await
        .unwrap();
    assert!(matches!(
        mail.update_rule(bob, mine.id, &rule("from", "y", "read", None))
            .await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        mail.delete_rule(bob, mine.id).await,
        Err(Error::NotFound)
    ));
    assert!(mail.rules(bob).await.unwrap().is_empty());
    assert!(
        mail.add_rule(ann, &rule("from", "", "read", None))
            .await
            .is_err()
    );
    assert!(
        mail.add_rule(ann, &rule("from", "x", "move", None))
            .await
            .is_err()
    );
    mail.delete_rule(ann, mine.id).await.unwrap();
}

#[sqlx::test]
async fn the_vacation_reply_goes_once_per_sender_and_never_to_machines_or_lists(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let mail = &w.cloud.mail;
    let domain = mail.add_domain("here.example").await.unwrap();
    mail.add_address(domain.id, "ann", ann, AddressKind::Primary)
        .await
        .unwrap();
    mail.add_address(domain.id, "bob", bob, AddressKind::Primary)
        .await
        .unwrap();
    let away = Vacation {
        is_enabled: true,
        subject: "Away".to_owned(),
        body: "Back on Monday".to_owned(),
        starts_at: None,
        ends_at: None,
    };
    mail.set_vacation(ann, &away).await.unwrap();
    mail.deliver(
        &[ann],
        message("ext@far.example", "ann@here.example", "one", ""),
    )
    .await
    .unwrap();
    mail.deliver(
        &[ann],
        message("ext@far.example", "ann@here.example", "two", ""),
    )
    .await
    .unwrap();
    mail.deliver(
        &[ann],
        message("noreply@far.example", "ann@here.example", "three", ""),
    )
    .await
    .unwrap();
    mail.deliver(
        &[ann],
        message(
            "list@far.example",
            "ann@here.example",
            "four",
            "List-Id: <l.far.example>\r\n",
        ),
    )
    .await
    .unwrap();
    let queued = mail.claim_due(10).await.unwrap();
    assert_eq!(queued.len(), 1);
    assert_eq!(queued[0].recipients[0].address, "ext@far.example");
    assert_eq!(queued[0].envelope_from, "");
    mail.deliver(
        &[ann],
        message("bob@here.example", "ann@here.example", "five", ""),
    )
    .await
    .unwrap();
    let theirs = mail
        .search(bob, Some(inbox(&w, bob).await), &Query::default())
        .await
        .unwrap();
    assert_eq!(theirs.len(), 1);
    assert_eq!(theirs[0].subject, "Away");
    let ended = Vacation {
        ends_at: Some(1),
        ..away
    };
    mail.set_vacation(ann, &ended).await.unwrap();
    mail.deliver(
        &[ann],
        message("late@far.example", "ann@here.example", "six", ""),
    )
    .await
    .unwrap();
    assert!(mail.claim_due(10).await.unwrap().is_empty());
}
