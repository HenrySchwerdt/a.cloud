use acloud_core::mail::Role;
use laravel::testing::prelude::*;
use serde_json::json;

use crate::world::{box_id, post_json, setup};

#[laravel::test(app = crate::support::app)]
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

#[laravel::test(app = crate::support::app)]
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
    assert!(
        !policy.contains("https:")
            && !policy.contains("script-src")
            && !policy.contains("allow-scripts")
    );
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

#[laravel::test(app = crate::support::app)]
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

#[laravel::test(app = crate::support::app)]
async fn flags_moves_and_deletes_change_the_mailbox(app: Application) {
    let s = setup(&app).await;
    let me = &s.alice;
    let seen = json!({ "mailboxId": s.inbox, "uids": [s.uid], "threadId": null, "flag": "seen", "value": true });
    post_json(&app, me, "/mail/messages/flags", seen)
        .await
        .assert_no_content();
    app.get("/mail")
        .acting_as(me)
        .await
        .assert_inertia()
        .equals("list.rows.0.unseen", 0);
    let step = |from: i64, to: &str| json!({ "mailboxId": from, "uids": [], "threadId": s.thread, "to": to });
    post_json(&app, me, "/mail/messages/move", step(s.inbox, "archive"))
        .await
        .assert_no_content();
    app.get("/mail")
        .acting_as(me)
        .await
        .assert_inertia()
        .has_count("list.rows", 0);
    let archived = box_id(&s.cloud, me.user.id, Role::Archive).await;
    app.get(format!("/mail/folders/{archived}"))
        .acting_as(me)
        .await
        .assert_inertia()
        .has_count("list.rows", 1);
    post_json(&app, me, "/mail/messages/move", step(archived, "trash"))
        .await
        .assert_no_content();
    let bin = box_id(&s.cloud, me.user.id, Role::Trash).await;
    post_json(&app, me, "/mail/messages/move", step(bin, "delete"))
        .await
        .assert_no_content();
    app.get(format!("/mail/folders/{bin}"))
        .acting_as(me)
        .await
        .assert_inertia()
        .has_count("list.rows", 0);
}

#[laravel::test(app = crate::support::app)]
async fn search_finds_messages_in_every_mailbox_by_subject_sender_and_preview(app: Application) {
    let s = setup(&app).await;
    for (term, count) in [
        ("Quarterly", 1),
        ("carol", 1),
        ("plain words", 1),
        ("nothing like it", 0),
    ] {
        let found = app
            .get(format!("/mail/search?q={}", term.replace(' ', "+")))
            .acting_as(&s.alice)
            .await;
        found
            .assert_ok()
            .assert_inertia()
            .has_count("list.rows", count)
            .equals("list.query", term);
    }
}

#[laravel::test(app = crate::support::app)]
async fn the_raw_message_is_shown_as_text_and_the_print_page_is_sandboxed(app: Application) {
    let s = setup(&app).await;
    let base = format!("/mail/messages/{}/{}", s.inbox, s.uid);
    let raw = app.get(format!("{base}/source")).acting_as(&s.alice).await;
    raw.assert_ok()
        .assert_header_contains("content-type", "text/plain")
        .assert_header("x-content-type-options", "nosniff");
    assert!(
        raw.text().contains("Subject: Quarterly report")
            && raw.text().contains("<script>alert(1)</script>")
    );
    let saved = app
        .get(format!("{base}/source?download=1"))
        .acting_as(&s.alice)
        .await;
    saved
        .assert_header("content-type", "message/rfc822")
        .assert_header_contains("content-disposition", "attachment");
    let print = app.get(format!("{base}/print")).acting_as(&s.alice).await;
    print.assert_ok();
    let policy = print
        .header("content-security-policy")
        .expect("csp")
        .to_owned();
    assert!(
        policy.contains("sandbox")
            && !policy.contains("allow-scripts")
            && !policy.contains("https:")
    );
    let page = print.text();
    assert!(page.contains("<th>Subject</th><td>Quarterly report</td>") && page.contains("Carol"));
    for kind in ["source", "print"] {
        app.get(format!("{base}/{kind}"))
            .acting_as(&s.bob)
            .await
            .assert_not_found();
    }
}
