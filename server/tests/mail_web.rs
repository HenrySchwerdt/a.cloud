#![expect(dead_code, clippy::expect_used)]

mod support;

use acloud_core::Cloud;
use acloud_core::mail::{AddressKind, Query, Role};
use app::support::Account;
use bytes::Bytes;
use laravel::http::client::Attachment;
use laravel::testing::prelude::*;
use serde_json::{Value, json};

const REPORT: &str = "From: Carol <carol@elsewhere.example>\r\nTo: alice@here.example\r\nSubject: Quarterly report\r\nMessage-ID: <q1@elsewhere.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"b1\"\r\n\r\n--b1\r\nContent-Type: multipart/alternative; boundary=\"b2\"\r\n\r\n--b2\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nplain words\r\n--b2\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>html <b>words</b></p><img src=\"https://tracker.example/p.gif\"><script>alert(1)</script>\r\n--b2--\r\n--b1\r\nContent-Type: text/html; name=\"page.html\"\r\nContent-Disposition: attachment; filename=\"page.html\"\r\n\r\n<script>alert(2)</script>\r\n--b1\r\nContent-Type: application/pdf; name=\"report.pdf\"\r\nContent-Disposition: attachment; filename=\"report.pdf\"\r\nContent-Transfer-Encoding: base64\r\n\r\nJVBERi0xLjQK\r\n--b1--\r\n";

struct Setup {
    cloud: Cloud,
    alice: Account,
    bob: Account,
    inbox: i64,
    uid: i64,
    thread: i64,
}

async fn setup(app: &Application) -> Setup {
    let alice = support::member(app, "alice", false).await;
    let bob = support::member(app, "bob", false).await;
    let cloud = app.resolve::<Cloud>().await;
    let domain = cloud.mail.add_domain("here.example").await.expect("domain");
    for (name, account) in [("alice", &alice), ("bob", &bob)] {
        cloud
            .mail
            .add_address(domain.id, name, account.user.id, AddressKind::Primary)
            .await
            .expect("address");
    }
    cloud
        .mail
        .deliver(&[alice.user.id], Bytes::from(REPORT))
        .await
        .expect("deliver");
    let inbox = cloud
        .mail
        .mailbox_by_role(alice.user.id, Role::Inbox)
        .await
        .expect("inbox")
        .id;
    let found = cloud
        .mail
        .search(alice.user.id, Some(inbox), &Query::default())
        .await
        .expect("search");
    Setup {
        cloud: (*cloud).clone(),
        alice,
        bob,
        inbox,
        uid: found[0].uid,
        thread: found[0].thread_id,
    }
}

fn fields(from: &str, to: &str, extra: Value) -> String {
    let mut base = json!({
        "from": from, "to": [to], "cc": [], "bcc": [], "subject": "Hello", "body": "Body text",
        "replyTo": null, "source": null, "keep": [], "draft": null
    });
    for (key, value) in extra.as_object().expect("object") {
        base[key] = value.clone();
    }
    base.to_string()
}

#[laravel::test(app = support::app)]
async fn the_page_lists_mailboxes_threads_and_the_open_conversation(app: Application) {
    let s = setup(&app).await;
    app.get("/mail").await.assert_redirect_to("/login");
    let list = app.get("/mail").acting_as(&s.alice).await;
    list.assert_ok()
        .assert_inertia()
        .component("mail/Mail")
        .has_count("mailboxes", 6)
        .has_count("list.rows", 1)
        .equals("list.rows.0.subject", "Quarterly report")
        .equals("list.rows.0.from", "Carol")
        .equals("list.rows.0.unseen", 1)
        .equals("senders.0.address", "alice@here.example");
    let open = app
        .get(format!("/mail?thread={}", s.thread))
        .acting_as(&s.alice)
        .await;
    open.assert_ok()
        .assert_inertia()
        .equals("thread.messages.0.hasHtml", true)
        .equals("thread.messages.0.hasRemoteContent", true)
        .equals("thread.messages.0.text", "plain words")
        .has_count("thread.messages.0.attachments", 2)
        .equals("thread.messages.0.attachments.1.name", "report.pdf");
}

#[laravel::test(app = support::app)]
async fn html_runs_in_a_sandbox_and_remote_images_wait_for_the_reader(app: Application) {
    let s = setup(&app).await;
    let path = format!("/mail/messages/{}/{}/body", s.inbox, s.uid);
    let blocked = app.get(&path).acting_as(&s.alice).await;
    blocked.assert_ok();
    let policy = blocked
        .header("content-security-policy")
        .expect("csp")
        .to_owned();
    assert!(policy.contains("sandbox") && policy.contains("default-src 'none'"));
    assert!(!policy.contains("https:") && !policy.contains("script-src"));
    assert!(
        blocked
            .header("content-type")
            .expect("type")
            .starts_with("text/html")
    );
    let allowed = app
        .get(format!("{path}?images=1"))
        .acting_as(&s.alice)
        .await;
    assert!(
        allowed
            .header("content-security-policy")
            .expect("csp")
            .contains("img-src 'self' data: https: http:")
    );
}

#[laravel::test(app = support::app)]
async fn attachments_are_downloads_with_the_declared_content_type(app: Application) {
    let s = setup(&app).await;
    let base = format!("/mail/messages/{}/{}/attachments", s.inbox, s.uid);
    let pdf = app.get(format!("{base}/1")).acting_as(&s.alice).await;
    pdf.assert_ok()
        .assert_header("content-type", "application/pdf")
        .assert_header_contains("content-disposition", "attachment; filename=\"report.pdf\"")
        .assert_header("x-content-type-options", "nosniff");
    let page = app.get(format!("{base}/0")).acting_as(&s.alice).await;
    page.assert_header("content-type", "application/octet-stream");
    app.get(format!("{base}/9"))
        .acting_as(&s.alice)
        .await
        .assert_not_found();
}

#[laravel::test(app = support::app)]
async fn flags_moves_and_deletes_change_the_mailbox(app: Application) {
    let s = setup(&app).await;
    let seen = json!({ "mailboxId": s.inbox, "uids": [s.uid], "threadId": null, "flag": "seen", "value": true });
    app.post("/mail/messages/flags")
        .acting_as(&s.alice)
        .json(seen)
        .await
        .assert_no_content();
    app.get("/mail")
        .acting_as(&s.alice)
        .await
        .assert_inertia()
        .equals("list.rows.0.unseen", 0);
    let archive =
        json!({ "mailboxId": s.inbox, "uids": [], "threadId": s.thread, "to": "archive" });
    app.post("/mail/messages/move")
        .acting_as(&s.alice)
        .json(archive)
        .await
        .assert_no_content();
    app.get("/mail")
        .acting_as(&s.alice)
        .await
        .assert_inertia()
        .has_count("list.rows", 0);
    let archived = s
        .cloud
        .mail
        .mailbox_by_role(s.alice.user.id, Role::Archive)
        .await
        .expect("archive")
        .id;
    app.get(format!("/mail/folders/{archived}"))
        .acting_as(&s.alice)
        .await
        .assert_inertia()
        .has_count("list.rows", 1);
    let trash = json!({ "mailboxId": archived, "uids": [], "threadId": s.thread, "to": "trash" });
    app.post("/mail/messages/move")
        .acting_as(&s.alice)
        .json(trash)
        .await
        .assert_no_content();
    let trash_box = s
        .cloud
        .mail
        .mailbox_by_role(s.alice.user.id, Role::Trash)
        .await
        .expect("trash")
        .id;
    let forever =
        json!({ "mailboxId": trash_box, "uids": [], "threadId": s.thread, "to": "delete" });
    app.post("/mail/messages/move")
        .acting_as(&s.alice)
        .json(forever)
        .await
        .assert_no_content();
    app.get(format!("/mail/folders/{trash_box}"))
        .acting_as(&s.alice)
        .await
        .assert_inertia()
        .has_count("list.rows", 0);
}

#[laravel::test(app = support::app)]
async fn sending_delivers_locally_queues_remote_mail_and_keeps_a_copy_with_bcc(app: Application) {
    let s = setup(&app).await;
    let body = json!({ "bcc": ["dave@far.example"], "subject": "Plans" });
    let sent = app
        .post("/mail/send")
        .acting_as(&s.alice)
        .attach(
            "files[]",
            Attachment::from_data(b"note".to_vec(), "note.txt"),
        )
        .form([(
            "fields",
            fields("alice@here.example", "bob@here.example", body),
        )])
        .await;
    sent.assert_no_content();
    let bob_inbox = s
        .cloud
        .mail
        .mailbox_by_role(s.bob.user.id, Role::Inbox)
        .await
        .expect("inbox")
        .id;
    let received = s
        .cloud
        .mail
        .search(s.bob.user.id, Some(bob_inbox), &Query::default())
        .await
        .expect("search");
    assert_eq!(received.len(), 1);
    assert_eq!(received[0].subject, "Plans");
    assert!(received[0].has_attachment);
    let raw = s.cloud.mail.raw(&received[0].blob).await.expect("raw");
    assert!(
        !String::from_utf8_lossy(&raw)
            .to_lowercase()
            .contains("dave@far.example")
    );
    let sent_box = s
        .cloud
        .mail
        .mailbox_by_role(s.alice.user.id, Role::Sent)
        .await
        .expect("sent")
        .id;
    let copy = s
        .cloud
        .mail
        .search(s.alice.user.id, Some(sent_box), &Query::default())
        .await
        .expect("search");
    let stored = s.cloud.mail.raw(&copy[0].blob).await.expect("raw");
    assert!(String::from_utf8_lossy(&stored).contains("dave@far.example"));
    let queued = s.cloud.mail.claim_due(10).await.expect("queue");
    assert_eq!(queued.len(), 1);
    assert_eq!(queued[0].recipients[0].address, "dave@far.example");
}

#[laravel::test(app = support::app)]
async fn drafts_are_replaced_when_saved_again_and_sending_a_reply_threads_it(app: Application) {
    let s = setup(&app).await;
    let first = app
        .post("/mail/drafts")
        .acting_as(&s.alice)
        .form([(
            "fields",
            fields("alice@here.example", "bob@here.example", json!({})),
        )])
        .await;
    first.assert_ok();
    let reference = first.json()["draft"].clone();
    let again = fields(
        "alice@here.example",
        "bob@here.example",
        json!({ "draft": reference, "subject": "Edited" }),
    );
    let second = app
        .post("/mail/drafts")
        .acting_as(&s.alice)
        .form([("fields", again)])
        .await;
    second.assert_ok();
    let drafts = s
        .cloud
        .mail
        .mailbox_by_role(s.alice.user.id, Role::Drafts)
        .await
        .expect("drafts")
        .id;
    let stored = s
        .cloud
        .mail
        .search(s.alice.user.id, Some(drafts), &Query::default())
        .await
        .expect("search");
    assert_eq!(stored.len(), 1);
    assert_eq!(stored[0].subject, "Edited");
    let answer = json!({ "replyTo": { "mailboxId": s.inbox, "uid": s.uid }, "draft": second.json()["draft"], "subject": "Re: Quarterly report" });
    app.post("/mail/send")
        .acting_as(&s.alice)
        .form([(
            "fields",
            fields("alice@here.example", "carol@elsewhere.example", answer),
        )])
        .await
        .assert_no_content();
    let thread = app
        .get(format!("/mail?thread={}", s.thread))
        .acting_as(&s.alice)
        .await;
    thread
        .assert_inertia()
        .has_count("thread.messages", 2)
        .equals("thread.messages.0.answered", true);
    let none = s
        .cloud
        .mail
        .search(s.alice.user.id, Some(drafts), &Query::default())
        .await
        .expect("search");
    assert!(none.is_empty());
}

#[laravel::test(app = support::app)]
async fn a_person_cannot_send_as_another_address(app: Application) {
    let s = setup(&app).await;
    app.post("/mail/send")
        .acting_as(&s.bob)
        .header("Accept", "application/json")
        .form([(
            "fields",
            fields("alice@here.example", "bob@here.example", json!({})),
        )])
        .await
        .assert_status(422);
    app.post("/mail/send")
        .acting_as(&s.bob)
        .header("Accept", "application/json")
        .form([(
            "fields",
            fields("bob@here.example", "not an address", json!({})),
        )])
        .await
        .assert_status(422);
}

#[laravel::test(app = support::app)]
async fn a_person_never_reads_or_changes_the_mail_of_another(app: Application) {
    let s = setup(&app).await;
    let bob = &s.bob;
    app.get(format!("/mail/folders/{}", s.inbox))
        .acting_as(bob)
        .await
        .assert_not_found();
    app.get(format!("/mail/messages/{}/{}/body", s.inbox, s.uid))
        .acting_as(bob)
        .await
        .assert_not_found();
    app.get(format!(
        "/mail/messages/{}/{}/attachments/1",
        s.inbox, s.uid
    ))
    .acting_as(bob)
    .await
    .assert_not_found();
    let flags = json!({ "mailboxId": s.inbox, "uids": [s.uid], "threadId": null, "flag": "seen", "value": true });
    app.post("/mail/messages/flags")
        .acting_as(bob)
        .json(flags)
        .await
        .assert_not_found();
    let delete = json!({ "mailboxId": s.inbox, "uids": [s.uid], "threadId": null, "to": "delete" });
    app.post("/mail/messages/move")
        .acting_as(bob)
        .json(delete)
        .await
        .assert_not_found();
    let own = app
        .get(format!("/mail?thread={}", s.thread))
        .acting_as(bob)
        .await;
    own.assert_inertia()
        .missing("thread.messages")
        .has_count("list.rows", 0);
    let search = app.get("/mail/search?q=Quarterly").acting_as(bob).await;
    search.assert_inertia().has_count("list.rows", 0);
    let reference = json!({ "mailboxId": s.inbox, "uid": s.uid });
    for extra in [
        json!({ "replyTo": reference }),
        json!({ "source": reference, "keep": [1] }),
    ] {
        app.post("/mail/send")
            .acting_as(bob)
            .form([(
                "fields",
                fields("bob@here.example", "bob@here.example", extra),
            )])
            .await
            .assert_not_found();
    }
    let discard = json!({ "draft": reference });
    app.post("/mail/send")
        .acting_as(bob)
        .form([(
            "fields",
            fields("bob@here.example", "alice@here.example", discard),
        )])
        .await
        .assert_no_content();
    let still = s.cloud.mail.message(s.alice.user.id, s.inbox, s.uid).await;
    assert!(still.is_ok());
}
