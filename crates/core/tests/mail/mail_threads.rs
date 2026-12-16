use bytes::Bytes;
use sqlx::PgPool;

use crate::support::{inbox, user, world};

fn mail(subject: &str, id: &str, in_reply_to: Option<&str>, references: &[&str]) -> Bytes {
    let mut head = format!(
        "From: a@b.example\r\nTo: c@d.example\r\nSubject: {subject}\r\nMessage-ID: <{id}>\r\n"
    );
    if let Some(parent) = in_reply_to {
        head.push_str(&format!("In-Reply-To: <{parent}>\r\n"));
    }
    if !references.is_empty() {
        let list: Vec<String> = references.iter().map(|r| format!("<{r}>")).collect();
        head.push_str(&format!("References: {}\r\n", list.join(" ")));
    }
    Bytes::from(format!("{head}\r\nbody"))
}

async fn threads_of(w: &crate::support::World, user_id: i64) -> Vec<i64> {
    let inbox = inbox(w, user_id).await;
    let uids = w.cloud.mail.all_uids(user_id, inbox).await.unwrap();
    w.cloud
        .mail
        .fetch(user_id, inbox, &uids)
        .await
        .unwrap()
        .into_iter()
        .map(|m| m.thread_id)
        .collect()
}

#[sqlx::test]
async fn replies_join_the_thread_by_in_reply_to_and_references(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let deliver = |bytes: Bytes| {
        let mail = w.cloud.mail.clone();
        async move { mail.deliver(&[ann], bytes).await.unwrap() }
    };
    deliver(mail("Plan", "a1@x", None, &[])).await;
    deliver(mail("Re: Plan", "b1@x", Some("a1@x"), &["a1@x"])).await;
    deliver(mail(
        "Totally different words",
        "c1@x",
        Some("b1@x"),
        &["a1@x", "b1@x"],
    ))
    .await;
    deliver(mail("Plan", "z1@x", None, &[])).await;
    deliver(mail("Other", "o1@x", None, &[])).await;
    let t = threads_of(&w, ann).await;
    assert_eq!(t[0], t[1]);
    assert_eq!(t[0], t[2]);
    assert_ne!(t[0], t[3]);
    assert_ne!(t[0], t[4]);
    assert_ne!(t[3], t[4]);
}

#[sqlx::test]
async fn a_reply_without_headers_joins_by_the_normalised_subject(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    for bytes in [
        mail("Budget 2027", "a@x", None, &[]),
        mail("RE: Budget 2027", "b@x", None, &[]),
        mail("Fwd: re: budget 2027", "c@x", None, &[]),
        mail("AW: Budget 2027", "d@x", None, &[]),
        mail("Budget 2027", "e@x", None, &[]),
    ] {
        w.cloud.mail.deliver(&[ann], bytes).await.unwrap();
    }
    let t = threads_of(&w, ann).await;
    assert_eq!(t[0], t[1]);
    assert_eq!(t[0], t[2]);
    assert_eq!(t[0], t[3]);
    assert_ne!(
        t[0], t[4],
        "a fresh mail with an old subject is a new conversation"
    );
}

#[sqlx::test]
async fn a_message_that_references_two_threads_merges_them(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    for bytes in [
        mail("One", "one@x", None, &[]),
        mail("Two", "two@x", None, &[]),
        mail("Join", "join@x", Some("two@x"), &["one@x", "two@x"]),
    ] {
        w.cloud.mail.deliver(&[ann], bytes).await.unwrap();
    }
    let t = threads_of(&w, ann).await;
    assert_eq!(t[0], t[1]);
    assert_eq!(t[1], t[2]);
    let threads: i64 = sqlx::query_scalar("SELECT count(*) FROM mail_threads")
        .fetch_one(&w.db)
        .await
        .unwrap();
    assert_eq!(threads, 1);
}

#[sqlx::test]
async fn threads_are_never_shared_between_users(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let m = mail("Shared", "same@x", None, &[]);
    w.cloud.mail.deliver(&[ann, bob], m).await.unwrap();
    let (a, b) = (threads_of(&w, ann).await, threads_of(&w, bob).await);
    assert_ne!(a[0], b[0]);
}

#[sqlx::test]
async fn emptied_threads_are_removed_with_their_last_message(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    w.cloud
        .mail
        .deliver(&[ann], mail("Gone", "g@x", None, &[]))
        .await
        .unwrap();
    let inbox = inbox(&w, ann).await;
    w.cloud
        .mail
        .remove_messages(ann, inbox, &[1])
        .await
        .unwrap();
    let left: i64 = sqlx::query_scalar("SELECT count(*) FROM mail_threads")
        .fetch_one(&w.db)
        .await
        .unwrap();
    assert_eq!(left, 0);
    assert_eq!(w.cloud.mail.purge_orphans().await.unwrap(), 0);
}
