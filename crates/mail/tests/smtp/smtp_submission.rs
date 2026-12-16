use std::time::Duration;

use acloud_core::mail::Role;
use mail_auth::{AuthenticatedMessage, DkimResult, Parameters};

use crate::support::{
    Client, Tuning, World, audit_count, deliver, dkim_fixture, messages, raw_of, start, submission,
    world,
};

async fn send_as_alice(
    running: &crate::support::Running,
    world: &World,
    to: &str,
    body: &str,
) -> (u16, String) {
    let mut client = submission(running, world, "alice").await;
    deliver(&mut client, "alice@here.example", to, body).await
}

fn composed(from: &str, extra: &str) -> String {
    format!(
        "From: {from}\r\nTo: bob@here.example, carol@remote.example\r\nSubject: hello\r\n{extra}\r\nbody\r\n"
    )
}

#[tokio::test]
async fn sb_11_every_from_and_sender_address_must_be_owned() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let cases = [
        ("From: bob@here.example\r\n", 553),
        (
            "From: \"Bob\" <bob@here.example>, alice@here.example\r\n",
            553,
        ),
        (
            "From: alice@here.example\r\nFrom: alice@here.example\r\n",
            553,
        ),
        ("From: g: alice@here.example;\r\n", 553),
        (
            "From: alice@here.example\r\nSender: bob@here.example\r\n",
            553,
        ),
        ("Subject: no from\r\n", 553),
        ("From: alice@here.example\r\n", 250),
        ("From: \"bob@here.example\" <alice@here.example>\r\n", 250),
        ("From: Alice <alice+news@here.example>\r\n", 250),
    ];
    for (head, code) in cases {
        let body = format!("{head}To: bob@here.example\r\nSubject: x\r\n\r\nhi\r\n");
        let (got, text) = send_as_alice(&running, &world, "bob@here.example", &body).await;
        assert_eq!(got, code, "{head:?}: {text}");
    }
}

#[tokio::test]
async fn sb_12_and_sb_13_headers_are_completed_client_trace_headers_dropped_and_bcc_removed() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let body = "From: alice@here.example\r\nTo: bob@here.example\r\nBcc: hidden@third.example\r\nSubject: s\r\nReceived: from forged by forged\r\nAuthentication-Results: forged\r\n\r\nhi\r\n";
    let (code, text) = send_as_alice(&running, &world, "bob@here.example", body).await;
    assert_eq!(code, 250, "{text}");
    let stored = messages(&world, world.bob).await;
    let raw = String::from_utf8(raw_of(&world, &stored[0]).await).unwrap();
    assert!(raw.contains("\r\nDate: ") || raw.starts_with("Date: "));
    assert!(raw.contains("Message-ID: <"));
    assert!(!raw.contains("forged"));
    assert!(!raw.contains("Bcc:") && !raw.contains("hidden@third.example"));
    assert!(raw.starts_with("Return-Path: <alice@here.example>\r\n"));
    assert!(raw.contains("with ESMTPSA"));
    assert!(messages(&world, world.alice).await.is_empty());
}

#[tokio::test]
async fn local_recipients_are_delivered_directly_and_remote_ones_are_queued_once() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let body = composed("alice@here.example", "");
    let mut client = submission(&running, &world, "alice").await;
    client.expect("MAIL FROM:<alice@here.example>", 250).await;
    client.expect("RCPT TO:<bob@here.example>", 250).await;
    client.expect("RCPT TO:<carol@remote.example>", 250).await;
    client.expect("RCPT TO:<dave@remote.example>", 250).await;
    client.expect("DATA", 354).await;
    client.send(format!("{body}.\r\n")).await;
    assert_eq!(client.reply().await.0, 250);
    assert_eq!(messages(&world, world.bob).await.len(), 1);
    let queued = world.cloud.mail.claim_due(10).await.unwrap();
    assert_eq!(queued.len(), 1);
    assert_eq!(queued[0].envelope_from, "alice@here.example");
    assert_eq!(queued[0].recipients.len(), 2);
    assert_eq!(queued[0].user_id, Some(world.alice));
}

#[tokio::test]
async fn dk_07_remote_mail_is_signed_with_the_domain_key_and_verifies() {
    let world = world().await;
    let fixture = dkim_fixture();
    world
        .records
        .put_dkim_key("sel._domainkey.here.example", &fixture.record);
    let domain = world.cloud.mail.domains().await.unwrap().remove(0);
    world
        .cloud
        .mail
        .set_dkim(domain.id, "sel", &fixture.pem)
        .await
        .unwrap();
    let running = start(&world, Tuning::default()).await;
    let body = "From: alice@here.example\r\nTo: carol@remote.example\r\nSubject: signed\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\nMessage-ID: <s@here.example>\r\n\r\nbody\r\n";
    let (code, text) = send_as_alice(&running, &world, "carol@remote.example", body).await;
    assert_eq!(code, 250, "{text}");
    let queued = world.cloud.mail.claim_due(10).await.unwrap();
    let raw = read_blob(&world, &queued[0].blob).await;
    assert!(raw.starts_with(b"DKIM-Signature: "));
    let parsed = AuthenticatedMessage::parse(&raw).unwrap();
    let dns = acloud_mail::Dns::fixture(world.records.clone()).unwrap();
    let results = dns
        .authenticator
        .verify_dkim(Parameters::new(&parsed).with_cache(&*dns.records))
        .await;
    assert_eq!(results[0].result(), &DkimResult::Pass);
}

#[tokio::test]
async fn dk_07_a_broken_key_sends_the_mail_unsigned_and_writes_an_audit_event() {
    let world = world().await;
    let domain = world.cloud.mail.domains().await.unwrap().remove(0);
    world
        .cloud
        .mail
        .set_dkim(domain.id, "sel", "not a key")
        .await
        .unwrap();
    let running = start(&world, Tuning::default()).await;
    let body = composed(
        "alice@here.example",
        "Date: Mon, 14 Dec 2026 10:00:00 +0000\r\n",
    );
    let (code, _) = send_as_alice(&running, &world, "carol@remote.example", &body).await;
    assert_eq!(code, 250);
    let queued = world.cloud.mail.claim_due(10).await.unwrap();
    let raw = read_blob(&world, &queued[0].blob).await;
    assert!(!raw.starts_with(b"DKIM-Signature: "));
    assert_eq!(audit_count(&world, "mail.dkim.unsigned").await, 1);
}

#[tokio::test]
async fn a_full_local_mailbox_is_reported_to_the_sender_instead_of_being_lost() {
    let world = world().await;
    let bob = world.cloud.users.find(world.bob).await.unwrap();
    world
        .cloud
        .users
        .update(
            bob.id,
            &acloud_core::users::UserUpdate {
                display_name: bob.display_name.clone(),
                email: None,
                is_admin: false,
                is_disabled: false,
                quota_bytes: Some(1),
            },
        )
        .await
        .unwrap();
    let running = start(&world, Tuning::default()).await;
    let body = "From: alice@here.example\r\nTo: bob@here.example\r\nSubject: big\r\n\r\nhi\r\n";
    let (code, text) = send_as_alice(&running, &world, "bob@here.example", body).await;
    assert_eq!(code, 250, "{text}");
    let notices = messages(&world, world.alice).await;
    assert_eq!(notices.len(), 1);
    let raw = raw_of(&world, &notices[0]).await;
    assert!(String::from_utf8_lossy(&raw).contains("bob@here.example"));
    let inbox = world
        .cloud
        .mail
        .mailbox_by_role(world.alice, Role::Inbox)
        .await
        .unwrap();
    assert_eq!(notices[0].mailbox_id, inbox.id);
}

#[tokio::test]
async fn sb_10_an_unauthenticated_session_never_reaches_the_queue() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = Client::greeting(running.submission).await;
    client.ehlo().await;
    tokio::time::sleep(Duration::from_millis(10)).await;
    assert_eq!(client.cmd("MAIL FROM:<alice@here.example>").await.0, 530);
    assert!(world.cloud.mail.claim_due(10).await.unwrap().is_empty());
}

async fn read_blob(world: &World, hash: &str) -> Vec<u8> {
    use futures_util::TryStreamExt;
    let stream = world
        .cloud
        .files
        .blobs()
        .read(hash, 0, u64::MAX)
        .await
        .unwrap();
    let chunks: Vec<bytes::Bytes> = stream.try_collect().await.unwrap();
    chunks.concat()
}
