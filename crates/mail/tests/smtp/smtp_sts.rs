use std::sync::Arc;
use std::time::Duration;

use acloud_core::mail::NewQueued;
use acloud_mail::outbound::policy::{self, Mode};
use acloud_mail::outbound::sts::policy_for;
use acloud_mail::outbound::{DeliveryConfig, Worker};
use acloud_mail::smtp::shutdown_channel;
use acloud_mail::{Dns, Records};
use bytes::Bytes;
use rustls::pki_types::CertificateDer;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

use crate::support::{
    Certificate, Running, Tuning, World, messages, raw_of, start, world, world_named,
};

struct Setup {
    local: World,
    remote: World,
    remote_running: Running,
    https_port: u16,
    policy_cert: Certificate,
    _directory: tempfile::TempDir,
}

fn certificate_for(directory: &tempfile::TempDir, name: &str) -> Certificate {
    let generated = rcgen::generate_simple_self_signed(vec![name.to_owned()]).unwrap();
    let cert_path = directory.path().join(format!("{name}.pem"));
    let key_path = directory.path().join(format!("{name}.key"));
    std::fs::write(&cert_path, generated.cert.pem()).unwrap();
    std::fs::write(&key_path, generated.signing_key.serialize_pem()).unwrap();
    Certificate {
        der: generated.cert.der().clone(),
        cert_path,
        key_path,
    }
}

async fn policy_server(certificate: &Certificate, head: &'static str, body: String) -> u16 {
    let acceptor =
        acloud_mail::tls::acceptor(&certificate.cert_path, &certificate.key_path).unwrap();
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    tokio::spawn(async move {
        loop {
            let Ok((stream, _)) = listener.accept().await else {
                return;
            };
            let (acceptor, body) = (acceptor.clone(), body.clone());
            tokio::spawn(async move {
                let Ok(mut stream) = acceptor.accept(stream).await else {
                    return;
                };
                let mut request = [0_u8; 1024];
                let _ = stream.read(&mut request).await;
                let reply = format!("{head}\r\nContent-Type: text/plain\r\n\r\n{body}");
                let _ = stream.write_all(reply.as_bytes()).await;
                let _ = stream.shutdown().await;
            });
        }
    });
    port
}

async fn setup(announce: &str, head: &'static str, body: String) -> Setup {
    let directory = tempfile::tempdir().unwrap();
    let local = world().await;
    let remote = world_named("remote.example", "carol", "dave").await;
    let remote_running = start(&remote, Tuning::default()).await;
    let policy_cert = certificate_for(&directory, "mta-sts.remote.example");
    let https_port = policy_server(&policy_cert, head, body).await;
    prepare(&local.records, announce);
    Setup {
        local,
        remote,
        remote_running,
        https_port,
        policy_cert,
        _directory: directory,
    }
}

fn prepare(records: &Records, announce: &str) {
    records.put_mx("remote.example", &["localhost"]);
    records.put_address("localhost", "127.0.0.1".parse().unwrap());
    records.put_address("mta-sts.remote.example", "127.0.0.1".parse().unwrap());
    if !announce.is_empty() {
        records.put_mta_sts("_mta-sts.remote.example", announce);
    }
}

fn worker(setup: &Setup, records: Arc<Records>, roots: Vec<CertificateDer<'static>>) -> Worker {
    let mut config = DeliveryConfig::new("mx.here.example", Dns::fixture(records).unwrap());
    config.smtp_port = setup.remote_running.inbound.port();
    config.https_port = setup.https_port;
    config.allow_local_addresses = true;
    config.tls_roots = roots;
    config.connect_timeout = Duration::from_secs(5);
    config.command_timeout = Duration::from_secs(5);
    Worker::new(
        setup.local.cloud.clone(),
        Arc::new(config),
        shutdown_channel().1,
    )
}

fn both_roots(setup: &Setup) -> Vec<CertificateDer<'static>> {
    vec![
        setup.remote_running.certificate.der.clone(),
        setup.policy_cert.der.clone(),
    ]
}

async fn queue(world: &World, subject: &str) -> i64 {
    let raw = format!(
        "From: alice@here.example\r\nTo: carol@remote.example\r\nSubject: {subject}\r\nMessage-ID: <{subject}@here.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\nbody\r\n"
    );
    world
        .cloud
        .mail
        .enqueue(NewQueued {
            user_id: Some(world.alice),
            envelope_from: "alice@here.example".to_owned(),
            recipients: vec!["carol@remote.example".to_owned()],
            raw: Bytes::from(raw),
            dsn_needed: true,
        })
        .await
        .unwrap()
}

fn enforce(mx: &str) -> String {
    format!("version: STSv1\r\nmode: enforce\r\nmx: {mx}\r\nmax_age: 86400\r\n")
}

async fn status_of(setup: &Setup, id: i64) -> String {
    let item = setup.local.cloud.mail.queue_item(id).await.unwrap();
    format!(
        "{} {}",
        item.recipients[0].status, item.recipients[0].last_error
    )
}

#[test]
fn a_policy_text_is_parsed_strictly_and_mx_patterns_match_one_label() {
    let policy = policy::parse(
        "version: STSv1\nmode: enforce\nmx: *.Mail.Example\nmx: mx2.example\nmax_age: 604800\n",
    )
    .unwrap();
    assert_eq!((policy.mode, policy.max_age), (Mode::Enforce, 604_800));
    assert!(policy::mx_allowed(&policy.mx, "a.mail.example."));
    assert!(!policy::mx_allowed(&policy.mx, "a.b.mail.example"));
    assert!(!policy::mx_allowed(&policy.mx, "mail.example"));
    assert!(policy::mx_allowed(&policy.mx, "MX2.example"));
    assert!(policy::parse("mode: enforce\nmx: a.example\nmax_age: 1\n").is_none());
    assert!(policy::parse("version: STSv1\nmode: enforce\nmax_age: 1\n").is_none());
    assert!(policy::parse("version: STSv1\nmode: sometimes\nmx: a\nmax_age: 1\n").is_none());
    assert!(policy::parse("version: STSv1\nmode: none\nmax_age: 5\n").is_some());
    assert_eq!(
        policy::parse("version: STSv1\nmode: none\nmax_age: 999999999\n")
            .unwrap()
            .max_age,
        policy::MAX_AGE_CAP
    );
}

#[tokio::test]
async fn an_enforcing_policy_delivers_over_validated_tls() {
    let s = setup("v=STSv1; id=one", "HTTP/1.0 200 OK", enforce("localhost")).await;
    let id = queue(&s.local, "enforced").await;
    worker(&s, s.local.records.clone(), both_roots(&s))
        .run_once()
        .await;
    assert!(status_of(&s, id).await.starts_with("delivered"));
    let received = messages(&s.remote, s.remote.alice).await;
    let raw = String::from_utf8(raw_of(&s.remote, &received[0]).await).unwrap();
    assert!(raw.contains("with ESMTPS"));
}

#[tokio::test]
async fn an_exchanger_the_policy_does_not_list_is_never_connected_to() {
    let s = setup(
        "v=STSv1; id=one",
        "HTTP/1.0 200 OK",
        enforce("mx.other.example"),
    )
    .await;
    let id = queue(&s.local, "unlisted").await;
    worker(&s, s.local.records.clone(), both_roots(&s))
        .run_once()
        .await;
    let status = status_of(&s, id).await;
    assert!(
        status.starts_with("deferred") && status.contains("MTA-STS"),
        "{status}"
    );
    assert!(messages(&s.remote, s.remote.alice).await.is_empty());
}

#[tokio::test]
async fn an_untrusted_certificate_under_an_enforcing_policy_defers_instead_of_downgrading() {
    let s = setup("v=STSv1; id=one", "HTTP/1.0 200 OK", enforce("localhost")).await;
    let id = queue(&s.local, "untrusted").await;
    let only_policy = vec![s.policy_cert.der.clone()];
    worker(&s, s.local.records.clone(), only_policy)
        .run_once()
        .await;
    assert!(status_of(&s, id).await.starts_with("deferred"));
    assert!(messages(&s.remote, s.remote.alice).await.is_empty());
}

#[tokio::test]
async fn testing_mode_delivers_even_when_the_certificate_cannot_be_validated() {
    let body = "version: STSv1\r\nmode: testing\r\nmx: localhost\r\nmax_age: 86400\r\n".to_owned();
    let s = setup("v=STSv1; id=one", "HTTP/1.0 200 OK", body).await;
    let id = queue(&s.local, "testing").await;
    let only_policy = vec![s.policy_cert.der.clone()];
    worker(&s, s.local.records.clone(), only_policy)
        .run_once()
        .await;
    assert!(status_of(&s, id).await.starts_with("delivered"));
}

#[tokio::test]
async fn a_cached_policy_keeps_enforcing_when_the_dns_record_and_the_policy_host_vanish() {
    let s = setup("v=STSv1; id=one", "HTTP/1.0 200 OK", enforce("localhost")).await;
    let first = queue(&s.local, "first").await;
    worker(&s, s.local.records.clone(), both_roots(&s))
        .run_once()
        .await;
    assert!(status_of(&s, first).await.starts_with("delivered"));
    let bare = Arc::new(Records::closed());
    bare.put_mx("remote.example", &["localhost"]);
    bare.put_address("localhost", "127.0.0.1".parse().unwrap());
    let second = queue(&s.local, "second").await;
    let only_remote_missing = vec![s.policy_cert.der.clone()];
    worker(&s, bare, only_remote_missing).run_once().await;
    assert!(status_of(&s, second).await.starts_with("deferred"));
    assert_eq!(messages(&s.remote, s.remote.alice).await.len(), 1);
}

#[tokio::test]
async fn a_redirect_or_an_oversized_policy_is_ignored() {
    let redirect = setup(
        "v=STSv1; id=one",
        "HTTP/1.0 302 Found",
        enforce("localhost"),
    )
    .await;
    let config = worker(
        &redirect,
        redirect.local.records.clone(),
        both_roots(&redirect),
    );
    let found = policy_for(&redirect.local.cloud, &config.config(), "remote.example").await;
    assert!(found.is_none());
    let huge = format!("{}{}", enforce("localhost"), "x".repeat(70_000));
    let big = setup("v=STSv1; id=one", "HTTP/1.0 200 OK", huge).await;
    let config = worker(&big, big.local.records.clone(), both_roots(&big));
    assert!(
        policy_for(&big.local.cloud, &config.config(), "remote.example")
            .await
            .is_none()
    );
}
