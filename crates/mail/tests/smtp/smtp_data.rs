use crate::support::{
    Client, Tuning, World, dkim_fixture, messages, open_transaction, raw_of, sign, start, world,
};
use acloud_core::mail::Role;

const SPF_PASS: &str = "v=spf1 ip4:127.0.0.1 -all";

async fn send(running: &crate::support::Running, from: &str, body: &str) -> (u16, String) {
    let mut client = open_transaction(running, from, "alice@here.example").await;
    client.send(format!("{body}.\r\n")).await;
    client.reply().await
}

async fn first_raw(world: &World) -> String {
    let stored = messages(world, world.alice).await;
    String::from_utf8(raw_of(world, &stored[0]).await).unwrap()
}

fn plain(from: &str) -> String {
    format!(
        "From: {from}\r\nTo: alice@here.example\r\nSubject: hi\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\nMessage-ID: <1@x>\r\n\r\nhello\r\n"
    )
}

#[tokio::test]
async fn sm_54_forged_authentication_headers_are_removed_and_ours_are_written_last() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let body = format!(
        "Authentication-Results: mx.here.example; dkim=pass forged\r\nReceived-SPF: pass forged\r\nReturn-Path: <forged@evil.example>\r\nX-Spam-Status: forged\r\nDelivered-To: forged@evil.example\r\n{}",
        plain("x@elsewhere.example")
    );
    let (code, text) = send(&running, "x@elsewhere.example", &body).await;
    assert_eq!(code, 250, "{text}");
    let raw = first_raw(&world).await;
    assert!(!raw.contains("forged"), "{raw}");
    assert!(raw.starts_with("Return-Path: <x@elsewhere.example>\r\n"));
    assert_eq!(raw.matches("Authentication-Results:").count(), 1);
    assert!(raw.contains("Received: from client.example"));
}

#[tokio::test]
async fn sm_53_forged_mail_from_our_own_domain_gets_our_dmarc_policy() {
    let world = world().await;
    world
        .records
        .put_dmarc("_dmarc.here.example", "v=DMARC1; p=reject");
    let running = start(&world, Tuning::default()).await;
    let (code, text) = send(&running, "bob@here.example", &plain("ceo@here.example")).await;
    assert_eq!(code, 550, "{text}");
    assert!(text.contains("5.7.1"));
    assert!(messages(&world, world.alice).await.is_empty());
}

#[tokio::test]
async fn dm_03_quarantine_policy_delivers_to_junk() {
    let world = world().await;
    world
        .records
        .put_dmarc("_dmarc.sender.example", "v=DMARC1; p=quarantine");
    let running = start(&world, Tuning::default()).await;
    let (code, text) = send(&running, "x@sender.example", &plain("x@sender.example")).await;
    assert_eq!(code, 250, "{text}");
    let junk = world
        .cloud
        .mail
        .mailbox_by_role(world.alice, Role::Junk)
        .await
        .unwrap();
    let found = messages(&world, world.alice).await;
    assert_eq!(found[0].mailbox_id, junk.id);
}

#[tokio::test]
async fn dm_01_an_aligned_spf_pass_is_delivered_and_recorded() {
    let world = world().await;
    world.records.put_spf("sender.example", SPF_PASS);
    world
        .records
        .put_dmarc("_dmarc.sender.example", "v=DMARC1; p=reject");
    let running = start(&world, Tuning::default()).await;
    let (code, text) = send(&running, "x@sender.example", &plain("x@sender.example")).await;
    assert_eq!(code, 250, "{text}");
    let raw = first_raw(&world).await;
    assert!(raw.contains("spf=pass"), "{raw}");
    assert!(raw.contains("dmarc=pass"), "{raw}");
}

#[tokio::test]
async fn dm_02_and_sm_05_from_headers_without_one_clear_author_domain_are_rejected() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    for from_block in [
        "Subject: no from\r\n".to_owned(),
        "From: a@evil.example\r\nFrom: victim@good.example\r\n".to_owned(),
        "From: <victim@good.example>, <a@evil.example>\r\n".to_owned(),
        "From: g: a@evil.example, b@good.example;\r\n".to_owned(),
    ] {
        let body = format!("{from_block}To: alice@here.example\r\n\r\nx\r\n");
        let (code, text) = send(&running, "x@evil.example", &body).await;
        assert_eq!(code, 550, "{from_block:?}: {text}");
    }
}

#[tokio::test]
async fn pa_01_a_malformed_from_never_produces_dmarc_pass_for_a_foreign_domain() {
    let world = world().await;
    world.records.put_spf("evil.example", SPF_PASS);
    world
        .records
        .put_dmarc("_dmarc.good.example", "v=DMARC1; p=reject");
    let running = start(&world, Tuning::default()).await;
    let variants = [
        "victim@good.example (a@evil.example)",
        "\"x@good.example\" <a@evil.example>",
        "victim@good.example@evil.example",
        "victim@good(.evil).example",
        "victim@good.\r\n example",
        "a@evil.example",
    ];
    for from in variants {
        let body = format!("From: {from}\r\nTo: alice@here.example\r\n\r\nx\r\n");
        let (code, _) = send(&running, "x@evil.example", &body).await;
        if code == 250 {
            let raw = first_raw(&world).await;
            assert!(
                !raw.contains("dmarc=pass header.from=good.example"),
                "{from}: {raw}"
            );
        }
    }
}

#[tokio::test]
async fn dk_03_a_signature_that_covers_only_a_prefix_of_the_body_does_not_count() {
    let world = world().await;
    let fixture = dkim_fixture();
    world
        .records
        .put_dkim_key("sel._domainkey.signer.example", &fixture.record);
    world
        .records
        .put_dmarc("_dmarc.signer.example", "v=DMARC1; p=reject");
    let running = start(&world, Tuning::default()).await;
    let message = plain("x@signer.example");
    let whole = sign(&fixture, "signer.example", "sel", &message, false);
    let (code, text) = send(&running, "x@signer.example", &whole).await;
    assert_eq!(code, 250, "{text}");
    let partial = sign(&fixture, "signer.example", "sel", &message, true);
    let (code, text) = send(
        &running,
        "x@signer.example",
        &format!("{partial}appended after the signed length\r\n"),
    )
    .await;
    assert_eq!(code, 550, "{text}");
}

#[tokio::test]
async fn qu_11_a_mail_loop_with_too_many_received_headers_is_refused() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let hops = "Received: from a by b; Mon, 14 Dec 2026 10:00:00 +0000\r\n".repeat(51);
    let (code, text) = send(
        &running,
        "x@elsewhere.example",
        &format!("{hops}{}", plain("x@elsewhere.example")),
    )
    .await;
    assert_eq!(code, 554, "{text}");
    assert!(text.contains("5.4.6"));
}

#[tokio::test]
async fn qu_10_a_full_mailbox_is_refused_inside_the_session_and_nothing_is_queued() {
    let world = world().await;
    let alice = world.cloud.users.find(world.alice).await.unwrap();
    world
        .cloud
        .users
        .update(
            alice.id,
            &acloud_core::users::UserUpdate {
                display_name: alice.display_name.clone(),
                email: None,
                is_admin: false,
                is_disabled: false,
                quota_bytes: Some(1),
            },
        )
        .await
        .unwrap();
    let running = start(&world, Tuning::default()).await;
    let (code, text) = send(
        &running,
        "victim@other.example",
        &plain("victim@other.example"),
    )
    .await;
    assert_eq!(code, 552, "{text}");
    assert!(world.cloud.mail.claim_due(10).await.unwrap().is_empty());
}

#[tokio::test]
async fn sm_01_limits_cut_recipients_size_line_length_and_messages() {
    let world = world().await;
    let mut tuning = Tuning::default();
    tuning.inbound.max_recipients = 2;
    tuning.inbound.max_message_bytes = 2000;
    tuning.inbound.max_messages = 2;
    let running = start(&world, tuning).await;
    let mut client = Client::greeting(running.inbound).await;
    client.ehlo().await;
    client
        .expect("MAIL FROM:<x@elsewhere.example> SIZE=999999", 552)
        .await;
    client.expect("MAIL FROM:<x@elsewhere.example>", 250).await;
    client.expect("RCPT TO:<alice@here.example>", 250).await;
    client.expect("RCPT TO:<bob@here.example>", 250).await;
    assert_eq!(client.cmd("RCPT TO:<alice+x@here.example>").await.0, 452);
    client.expect("DATA", 354).await;
    client
        .send(format!(
            "From: a@elsewhere.example\r\n\r\n{}\r\n.\r\n",
            "x".repeat(5000)
        ))
        .await;
    assert_eq!(client.reply().await.0, 552);
    client.expect("NOOP", 250).await;
    let mut long = Client::greeting(running.inbound).await;
    long.send(format!("EHLO {}\r\n", "a".repeat(5000))).await;
    assert_eq!(long.reply().await.0, 500);
    assert!(long.closed().await);
}

#[tokio::test]
async fn sm_01_commands_before_ehlo_are_refused_and_the_greeting_phase_times_out() {
    let world = world().await;
    let mut tuning = Tuning::default();
    tuning.inbound.greeting_timeout = std::time::Duration::from_millis(300);
    let running = start(&world, tuning).await;
    let mut client = Client::greeting(running.inbound).await;
    assert_eq!(client.cmd("MAIL FROM:<x@elsewhere.example>").await.0, 503);
    let mut silent = Client::greeting(running.inbound).await;
    assert_eq!(silent.reply().await.0, 421);
    assert!(silent.closed().await);
}
