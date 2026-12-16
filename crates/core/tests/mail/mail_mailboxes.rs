use acloud_core::Error;
use acloud_core::mail::Role;
use sqlx::PgPool;

use crate::support::{user, world};

#[sqlx::test]
async fn special_mailboxes_are_created_lazily_once_and_idempotently(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let none: i64 = sqlx::query_scalar("SELECT count(*) FROM mail_mailboxes")
        .fetch_one(&w.db)
        .await
        .unwrap();
    assert_eq!(none, 0);

    let first = w.cloud.mail.mailboxes(ann).await.unwrap();
    let again = w.cloud.mail.ensure_special_mailboxes(ann).await.unwrap();
    assert_eq!(first, again);
    let names: Vec<&str> = first.iter().map(|m| m.name.as_str()).collect();
    assert_eq!(
        names,
        ["Archive", "Drafts", "INBOX", "Junk", "Sent", "Trash"]
    );
    for role in Role::ALL {
        let found = first.iter().find(|m| m.role() == Some(role)).unwrap();
        assert_eq!(found.name, role.name());
    }
    assert_eq!(Role::Trash.special_use(), Some("\\Trash"));
    assert_eq!(Role::Inbox.special_use(), None);
}

#[sqlx::test]
async fn concurrent_first_use_still_creates_each_special_mailbox_once(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let mut tasks = Vec::new();
    for _ in 0..8 {
        let mail = w.cloud.mail.clone();
        tasks.push(tokio::spawn(async move {
            mail.mailboxes(ann).await.unwrap().len()
        }));
    }
    for task in tasks {
        assert_eq!(task.await.unwrap(), 6);
    }
}

#[sqlx::test]
async fn uidvalidity_is_nonzero_per_mailbox_and_stable_across_use(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let before = w.cloud.mail.mailboxes(ann).await.unwrap();
    assert!(
        before
            .iter()
            .all(|m| (1..=i64::from(u32::MAX)).contains(&m.uidvalidity))
    );
    let inbox = before.iter().find(|m| m.name == "INBOX").unwrap();
    for n in 0..5 {
        crate::support::put(&w, ann, inbox.id, &format!("m{n}")).await;
    }
    w.cloud
        .mail
        .rename_mailbox(
            ann,
            w.cloud.mail.create_mailbox(ann, "Old").await.unwrap().id,
            "New",
        )
        .await
        .unwrap();
    let after = w.cloud.mail.mailboxes(ann).await.unwrap();
    for mailbox in &before {
        let same = after.iter().find(|m| m.id == mailbox.id).unwrap();
        assert_eq!(same.uidvalidity, mailbox.uidvalidity);
    }
    let a = w.cloud.mail.create_mailbox(ann, "A").await.unwrap();
    let b = w.cloud.mail.create_mailbox(ann, "B").await.unwrap();
    assert_ne!(a.uidvalidity, b.uidvalidity);
}

#[sqlx::test]
async fn hierarchy_is_created_renamed_and_deleted_with_the_slash_delimiter(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let leaf = w
        .cloud
        .mail
        .create_mailbox(ann, "Work/Projects/Alpha")
        .await
        .unwrap();
    let names: Vec<String> = w
        .cloud
        .mail
        .mailboxes(ann)
        .await
        .unwrap()
        .into_iter()
        .map(|m| m.name)
        .collect();
    assert!(names.contains(&"Work".to_owned()) && names.contains(&"Work/Projects".to_owned()));
    assert!(matches!(
        w.cloud
            .mail
            .create_mailbox(ann, "Work/Projects/Alpha")
            .await,
        Err(Error::AlreadyExists(_))
    ));

    let work = w.cloud.mail.mailbox_named(ann, "Work").await.unwrap();
    let moved = w
        .cloud
        .mail
        .rename_mailbox(ann, work.id, "Job")
        .await
        .unwrap();
    assert_eq!(moved.name, "Job");
    let leaf_now = w.cloud.mail.mailbox(ann, leaf.id).await.unwrap();
    assert_eq!(leaf_now.name, "Job/Projects/Alpha");
    assert_eq!(leaf_now.uidvalidity, leaf.uidvalidity);

    assert!(w.cloud.mail.delete_mailbox(ann, work.id).await.is_err());
    w.cloud.mail.delete_mailbox(ann, leaf.id).await.unwrap();
    let projects = w
        .cloud
        .mail
        .mailbox_named(ann, "Job/Projects")
        .await
        .unwrap();
    w.cloud.mail.delete_mailbox(ann, projects.id).await.unwrap();
    w.cloud.mail.delete_mailbox(ann, work.id).await.unwrap();
    assert!(matches!(
        w.cloud.mail.mailbox(ann, work.id).await,
        Err(Error::NotFound)
    ));
}

#[sqlx::test]
async fn special_mailboxes_are_protected_and_inbox_is_case_insensitive(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let inbox = w.cloud.mail.mailbox_named(ann, "inbox").await.unwrap();
    assert_eq!(inbox.name, "INBOX");
    assert!(
        w.cloud
            .mail
            .rename_mailbox(ann, inbox.id, "Other")
            .await
            .is_err()
    );
    assert!(w.cloud.mail.delete_mailbox(ann, inbox.id).await.is_err());
    assert!(matches!(
        w.cloud.mail.create_mailbox(ann, "Inbox").await,
        Err(Error::AlreadyExists(_))
    ));
    let child = w.cloud.mail.create_mailbox(ann, "inbox/Sub").await.unwrap();
    assert_eq!(child.name, "INBOX/Sub");
    assert!(matches!(
        w.cloud.mail.create_mailbox(ann, "Drafts").await,
        Err(Error::AlreadyExists(_))
    ));
}

#[sqlx::test]
async fn hostile_mailbox_names_are_refused(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let long = "x".repeat(129);
    let deep = ["a"; 11].join("/");
    for bad in [
        "",
        "/",
        "a//b",
        "/a",
        "a/",
        "a\u{0}b",
        "a\nb",
        "wild*card",
        "per%cent",
        "..",
        " pad",
        &long,
        &deep,
    ] {
        assert!(
            w.cloud.mail.create_mailbox(ann, bad).await.is_err(),
            "{bad:?}"
        );
    }
}

#[sqlx::test]
async fn subscriptions_are_per_mailbox_and_owned_by_the_user(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let mailbox = w.cloud.mail.create_mailbox(ann, "Lists").await.unwrap();
    assert!(mailbox.is_subscribed);
    w.cloud
        .mail
        .set_subscribed(ann, mailbox.id, false)
        .await
        .unwrap();
    assert!(
        !w.cloud
            .mail
            .mailbox(ann, mailbox.id)
            .await
            .unwrap()
            .is_subscribed
    );
    assert!(matches!(
        w.cloud.mail.set_subscribed(bob, mailbox.id, true).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        w.cloud.mail.mailbox(bob, mailbox.id).await,
        Err(Error::NotFound)
    ));
}
