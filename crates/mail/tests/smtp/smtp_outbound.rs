use std::sync::Arc;
use std::time::Duration;

use acloud_core::mail::NewQueued;
use acloud_mail::outbound::{DeliveryConfig, Worker};
use acloud_mail::smtp::shutdown_channel;
use bytes::Bytes;
use tokio::net::TcpListener;

use crate::support::{
    Tuning, World, deliver, messages, raw_of, start, submission, world, world_named,
};

struct Pair {
    local: World,
    remote: World,
    port: u16,
    _running: crate::support::Running,
    _local: crate::support::Running,
}

async fn pair() -> Pair {
    let local = world().await;
    let remote = world_named("remote.example", "carol", "dave").await;
    let remote_running = start(&remote, Tuning::default()).await;
    let local_running = start(&local, Tuning::default()).await;
    local
        .records
        .put_mx("remote.example", &["mx.remote.example"]);
    local
        .records
        .put_address("mx.remote.example", "127.0.0.1".parse().unwrap());
    Pair {
        port: remote_running.inbound.port(),
        local,
        remote,
        _running: remote_running,
        _local: local_running,
    }
}

fn worker(world: &World, port: u16, allow_local: bool) -> Worker {
    let dns = acloud_mail::Dns::fixture(world.records.clone()).unwrap();
    let mut config = DeliveryConfig::new("mx.here.example", dns);
    config.smtp_port = port;
    config.allow_local_addresses = allow_local;
    config.connect_timeout = Duration::from_secs(5);
    config.command_timeout = Duration::from_secs(5);
    let (_, shutdown) = shutdown_channel();
    Worker::new(world.cloud.clone(), Arc::new(config), shutdown)
}

fn mail(subject: &str) -> Bytes {
    Bytes::from(format!(
        "From: alice@here.example\r\nTo: carol@remote.example\r\nSubject: {subject}\r\nMessage-ID: <{subject}@here.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\nbody text\r\n"
    ))
}

async fn queue(world: &World, to: &[&str], raw: Bytes, from: &str) -> i64 {
    world
        .cloud
        .mail
        .enqueue(NewQueued {
            user_id: Some(world.alice),
            envelope_from: from.to_owned(),
            recipients: to.iter().map(|a| (*a).to_owned()).collect(),
            raw,
            dsn_needed: true,
        })
        .await
        .unwrap()
}

#[tokio::test]
async fn submitted_mail_for_another_server_is_delivered_with_opportunistic_tls() {
    let pair = pair().await;
    let running = &pair._local;
    let mut client = submission(running, &pair.local, "alice").await;
    let body =
        "From: alice@here.example\r\nTo: carol@remote.example\r\nSubject: out\r\n\r\nhello\r\n";
    let (code, text) = deliver(
        &mut client,
        "alice@here.example",
        "carol@remote.example",
        body,
    )
    .await;
    assert_eq!(code, 250, "{text}");
    let handled = worker(&pair.local, pair.port, true).run_once().await;
    assert_eq!(handled, 1);
    let received = messages(&pair.remote, pair.remote.alice).await;
    assert_eq!(received.len(), 1);
    let raw = String::from_utf8(raw_of(&pair.remote, &received[0]).await).unwrap();
    assert!(raw.contains("with ESMTPS"), "{raw}");
    assert!(raw.contains("Return-Path: <alice@here.example>"));
}

#[tokio::test]
async fn qu_02_addresses_in_private_ranges_are_never_connected_to() {
    let pair = pair().await;
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    let id = queue(
        &pair.local,
        &["carol@remote.example"],
        mail("ssrf"),
        "alice@here.example",
    )
    .await;
    let handled = worker(&pair.local, port, false).run_once().await;
    assert_eq!(handled, 1);
    assert!(
        tokio::time::timeout(Duration::from_millis(200), listener.accept())
            .await
            .is_err()
    );
    let item = pair.local.cloud.mail.queue_item(id).await.unwrap();
    assert!(item.finished_at.is_none());
    assert!(item.recipients.iter().all(|r| r.status == "deferred"));
    assert!(messages(&pair.remote, pair.remote.alice).await.is_empty());
}

#[tokio::test]
async fn qu_05_a_permanent_failure_returns_a_notice_with_headers_only_to_the_sender() {
    let pair = pair().await;
    let id = queue(
        &pair.local,
        &["ghost@remote.example"],
        mail("bounce"),
        "alice@here.example",
    )
    .await;
    let worker = worker(&pair.local, pair.port, true);
    worker.run_once().await;
    let item = pair.local.cloud.mail.queue_item(id).await.unwrap();
    assert_eq!(item.recipients[0].status, "failed");
    worker.run_once().await;
    let notices = messages(&pair.local, pair.local.alice).await;
    assert_eq!(notices.len(), 1);
    let raw = raw_of(&pair.local, &notices[0]).await;
    let text = String::from_utf8(raw.clone()).unwrap();
    assert!(text.contains("multipart/report"));
    assert!(text.contains("Final-Recipient: rfc822; ghost@remote.example"));
    assert!(text.contains("Auto-Submitted: auto-replied"));
    assert!(
        !text.contains("body text"),
        "the body must never be returned"
    );
    assert!(text.contains("Subject: bounce"));
    assert!(mail_parser::MessageParser::default().parse(&raw).is_some());
}

#[tokio::test]
async fn qu_10_a_message_with_the_null_sender_never_produces_a_notice() {
    let pair = pair().await;
    let id = queue(&pair.local, &["ghost@remote.example"], mail("null"), "").await;
    let worker = worker(&pair.local, pair.port, true);
    worker.run_once().await;
    worker.run_once().await;
    let item = pair.local.cloud.mail.queue_item(id).await.unwrap();
    assert_eq!(item.recipients[0].status, "failed");
    assert!(messages(&pair.local, pair.local.alice).await.is_empty());
    assert!(
        pair.local
            .cloud
            .mail
            .claim_due(10)
            .await
            .unwrap()
            .is_empty()
    );
}

#[tokio::test]
async fn sm_19_stored_bare_line_feeds_are_sent_as_crlf_only() {
    let pair = pair().await;
    let raw = Bytes::from_static(
        b"From: alice@here.example\nTo: carol@remote.example\nSubject: lf\n\nline one\nline two\n.dot line\n",
    );
    queue(
        &pair.local,
        &["carol@remote.example"],
        raw,
        "alice@here.example",
    )
    .await;
    worker(&pair.local, pair.port, true).run_once().await;
    let received = messages(&pair.remote, pair.remote.alice).await;
    assert_eq!(received.len(), 1);
    let stored = String::from_utf8(raw_of(&pair.remote, &received[0]).await).unwrap();
    assert!(
        stored.contains("\r\n\r\nline one\r\nline two\r\n.dot line\r\n"),
        "{stored:?}"
    );
}

#[tokio::test]
async fn a_temporary_failure_defers_the_recipient_and_keeps_the_message_queued() {
    let pair = pair().await;
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    tokio::spawn(async move {
        loop {
            let _ = listener.accept().await;
        }
    });
    let id = queue(
        &pair.local,
        &["carol@remote.example"],
        mail("defer"),
        "alice@here.example",
    )
    .await;
    worker(&pair.local, port, true).run_once().await;
    let item = pair.local.cloud.mail.queue_item(id).await.unwrap();
    assert!(item.finished_at.is_none());
    assert_eq!(item.recipients[0].status, "deferred");
    assert_eq!(item.attempts, 1);
}

#[tokio::test]
async fn no_more_connections_than_allowed_are_open_to_one_domain_at_a_time() {
    use std::sync::atomic::{AtomicUsize, Ordering};
    let pair = pair().await;
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    let open = Arc::new(AtomicUsize::new(0));
    let peak = Arc::new(AtomicUsize::new(0));
    let (seen_open, seen_peak) = (Arc::clone(&open), Arc::clone(&peak));
    tokio::spawn(async move {
        loop {
            let Ok((stream, _)) = listener.accept().await else {
                return;
            };
            let (open, peak) = (Arc::clone(&seen_open), Arc::clone(&seen_peak));
            tokio::spawn(async move {
                let now = open.fetch_add(1, Ordering::SeqCst) + 1;
                peak.fetch_max(now, Ordering::SeqCst);
                tokio::time::sleep(Duration::from_millis(300)).await;
                drop(stream);
                open.fetch_sub(1, Ordering::SeqCst);
            });
        }
    });
    for index in 0..6 {
        queue(
            &pair.local,
            &["carol@remote.example"],
            mail(&format!("lane{index}")),
            "alice@here.example",
        )
        .await;
    }
    let mut limited = worker(&pair.local, port, true);
    let mut config = (*limited.config()).clone();
    config.per_domain = 2;
    limited = Worker::new(
        pair.local.cloud.clone(),
        Arc::new(config),
        shutdown_channel().1,
    );
    assert_eq!(limited.run_once().await, 6);
    assert_eq!(peak.load(Ordering::SeqCst), 2);
}

#[tokio::test]
async fn queued_mail_from_inside_core_is_signed_with_the_domain_key_when_it_leaves() {
    let pair = pair().await;
    let fixture = crate::support::dkim_fixture();
    let domain = pair.local.cloud.mail.domains().await.unwrap().remove(0);
    pair.local
        .cloud
        .mail
        .set_dkim(domain.id, "sel", &fixture.pem)
        .await
        .unwrap();
    queue(
        &pair.local,
        &["carol@remote.example"],
        mail("vacation"),
        "alice@here.example",
    )
    .await;
    let dns = acloud_mail::Dns::fixture(pair.local.records.clone()).unwrap();
    let mut config = DeliveryConfig::new("mx.here.example", dns);
    config.smtp_port = pair.port;
    config.allow_local_addresses = true;
    config.keys = Some(Arc::new(|sealed| Some(sealed.to_owned())));
    let (_, shutdown) = shutdown_channel();
    Worker::new(pair.local.cloud.clone(), Arc::new(config), shutdown)
        .run_once()
        .await;
    let received = messages(&pair.remote, pair.remote.alice).await;
    assert_eq!(received.len(), 1);
    let raw = String::from_utf8(raw_of(&pair.remote, &received[0]).await).unwrap();
    assert!(raw.contains("DKIM-Signature: v=1;"), "{raw}");
    assert!(raw.contains("d=here.example"));
}

#[tokio::test]
async fn a_destination_that_keeps_refusing_connections_is_left_alone_until_it_answers() {
    let pair = pair().await;
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    tokio::spawn(async move {
        loop {
            let _ = listener.accept().await;
        }
    });
    for index in 0..3 {
        queue(
            &pair.local,
            &["carol@remote.example"],
            mail(&format!("down{index}")),
            "alice@here.example",
        )
        .await;
    }
    assert_eq!(worker(&pair.local, port, true).run_once().await, 3);
    let state = pair
        .local
        .cloud
        .mail
        .destination_state("remote.example")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(state.failures, 3);
    assert!(
        pair.local
            .cloud
            .mail
            .destination_wait("remote.example")
            .await
            .unwrap()
            > 0
    );
    let id = queue(
        &pair.local,
        &["carol@remote.example"],
        mail("waiting"),
        "alice@here.example",
    )
    .await;
    worker(&pair.local, pair.port, true).run_once().await;
    let item = pair.local.cloud.mail.queue_item(id).await.unwrap();
    assert_eq!(item.recipients[0].status, "deferred");
    assert!(item.recipients[0].last_error.contains("backing off"));
    assert!(messages(&pair.remote, pair.remote.alice).await.is_empty());
}

#[tokio::test]
async fn a_delivery_clears_the_failures_counted_against_a_destination() {
    let pair = pair().await;
    pair.local
        .cloud
        .mail
        .destination_failed("remote.example")
        .await
        .unwrap();
    pair.local
        .cloud
        .mail
        .destination_failed("remote.example")
        .await
        .unwrap();
    queue(
        &pair.local,
        &["carol@remote.example"],
        mail("back"),
        "alice@here.example",
    )
    .await;
    worker(&pair.local, pair.port, true).run_once().await;
    assert_eq!(messages(&pair.remote, pair.remote.alice).await.len(), 1);
    assert!(
        pair.local
            .cloud
            .mail
            .destination_state("remote.example")
            .await
            .unwrap()
            .is_none()
    );
}
