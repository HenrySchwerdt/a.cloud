use std::sync::{Arc, Mutex};
use std::time::Duration;

use acloud_core::mail::{NewQueued, RelaySettings};
use acloud_mail::Dns;
use acloud_mail::outbound::relay::probe;
use acloud_mail::outbound::{DeliveryConfig, Relay, RelayTls, Worker};
use acloud_mail::smtp::shutdown_channel;
use base64::Engine;
use bytes::Bytes;
use rustls::pki_types::CertificateDer;
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::net::TcpListener;
use tokio_rustls::TlsAcceptor;

use crate::support::{World, world};

const USERNAME: &str = "relay-user";
const SECRET: &str = "relay-secret";

type Log = Arc<Mutex<Vec<String>>>;

struct FakeRelay {
    port: u16,
    certificate: CertificateDer<'static>,
    log: Log,
    _directory: tempfile::TempDir,
}

fn record(log: &Log, line: &str) {
    log.lock().unwrap().push(line.to_owned());
}

async fn converse<S: AsyncRead + AsyncWrite + Unpin>(stream: S, log: Log) {
    let mut lines = BufReader::new(stream);
    let mut line = String::new();
    loop {
        line.clear();
        if lines.read_line(&mut line).await.unwrap_or(0) == 0 {
            return;
        }
        let command = line.trim_end().to_owned();
        record(&log, &command);
        let upper = command.to_ascii_uppercase();
        let reply: &[u8] = if upper.starts_with("EHLO") {
            b"250-relay.test\r\n250 AUTH PLAIN\r\n"
        } else if upper.starts_with("AUTH PLAIN ") {
            b"235 2.7.0 accepted\r\n"
        } else if upper.starts_with("MAIL FROM") || upper.starts_with("RCPT TO") {
            b"250 2.1.0 ok\r\n"
        } else if upper == "DATA" {
            lines.get_mut().write_all(b"354 go on\r\n").await.unwrap();
            let mut body = String::new();
            loop {
                line.clear();
                lines.read_line(&mut line).await.unwrap();
                if line == ".\r\n" {
                    break;
                }
                body.push_str(&line);
            }
            record(&log, &format!("BODY {body}"));
            b"250 2.0.0 queued\r\n"
        } else if upper == "QUIT" {
            let _ = lines.get_mut().write_all(b"221 bye\r\n").await;
            return;
        } else {
            b"502 5.5.2 unknown\r\n"
        };
        lines.get_mut().write_all(reply).await.unwrap();
    }
}

async fn plain_phase(
    stream: tokio::net::TcpStream,
    acceptor: TlsAcceptor,
    offers_tls: bool,
    log: Log,
) {
    let mut lines = BufReader::new(stream);
    let mut line = String::new();
    loop {
        line.clear();
        if lines.read_line(&mut line).await.unwrap_or(0) == 0 {
            return;
        }
        let command = line.trim_end().to_ascii_uppercase();
        record(&log, &format!("PLAIN {command}"));
        if command.starts_with("EHLO") {
            let reply: &[u8] = if offers_tls {
                b"250-relay.test\r\n250 STARTTLS\r\n"
            } else {
                b"250-relay.test\r\n250 AUTH PLAIN\r\n"
            };
            lines.get_mut().write_all(reply).await.unwrap();
        } else if command == "STARTTLS" && offers_tls {
            lines
                .get_mut()
                .write_all(b"220 2.0.0 ready\r\n")
                .await
                .unwrap();
            let secure = acceptor.accept(lines.into_inner()).await.unwrap();
            converse(secure, log).await;
            return;
        } else if command == "QUIT" {
            let _ = lines.get_mut().write_all(b"221 bye\r\n").await;
            return;
        } else {
            lines
                .get_mut()
                .write_all(b"530 5.7.0 STARTTLS first\r\n")
                .await
                .unwrap();
        }
    }
}

async fn fake_relay(tls: RelayTls, offers_tls: bool) -> FakeRelay {
    let directory = tempfile::tempdir().unwrap();
    let generated = rcgen::generate_simple_self_signed(vec!["localhost".to_owned()]).unwrap();
    let cert_path = directory.path().join("relay.pem");
    let key_path = directory.path().join("relay.key");
    std::fs::write(&cert_path, generated.cert.pem()).unwrap();
    std::fs::write(&key_path, generated.signing_key.serialize_pem()).unwrap();
    let acceptor = acloud_mail::tls::acceptor(&cert_path, &key_path).unwrap();
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    let log: Log = Arc::default();
    let shared = log.clone();
    tokio::spawn(async move {
        while let Ok((mut stream, _)) = listener.accept().await {
            let (acceptor, log) = (acceptor.clone(), shared.clone());
            let tls = tls.clone();
            tokio::spawn(async move {
                match tls {
                    RelayTls::Implicit => {
                        let Ok(mut secure) = acceptor.accept(stream).await else {
                            return;
                        };
                        secure.write_all(b"220 relay.test ready\r\n").await.unwrap();
                        converse(secure, log).await;
                    }
                    RelayTls::StartTls => {
                        stream.write_all(b"220 relay.test ready\r\n").await.unwrap();
                        plain_phase(stream, acceptor, offers_tls, log).await;
                    }
                }
            });
        }
    });
    FakeRelay {
        port,
        certificate: generated.cert.der().clone(),
        log,
        _directory: directory,
    }
}

fn worker(world: &World, relay: &FakeRelay, tls: RelayTls, trusted: bool) -> Worker {
    let mut config = DeliveryConfig::new(
        "mx.here.example",
        Dns::fixture(world.records.clone()).unwrap(),
    );
    config.allow_local_addresses = true;
    config.connect_timeout = Duration::from_secs(5);
    config.command_timeout = Duration::from_secs(5);
    if trusted {
        config.tls_roots = vec![relay.certificate.clone()];
    }
    config.relay = Some(Relay {
        host: "localhost".to_owned(),
        port: relay.port,
        tls,
        login: Some((USERNAME.to_owned(), SECRET.to_owned())),
    });
    Worker::new(world.cloud.clone(), Arc::new(config), shutdown_channel().1)
}

async fn queue(world: &World) -> i64 {
    let raw = "From: alice@here.example\r\nTo: carol@nowhere.example\r\nSubject: relayed\r\nMessage-ID: <relayed@here.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\nbody\r\n";
    world
        .cloud
        .mail
        .enqueue(NewQueued {
            user_id: Some(world.alice),
            envelope_from: "alice@here.example".to_owned(),
            recipients: vec!["carol@nowhere.example".to_owned()],
            raw: Bytes::from(raw),
            dsn_needed: true,
        })
        .await
        .unwrap()
}

async fn status_of(world: &World, id: i64) -> String {
    let item = world.cloud.mail.queue_item(id).await.unwrap();
    format!(
        "{} {}",
        item.recipients[0].status, item.recipients[0].last_error
    )
}

fn login_line() -> String {
    let plain = format!("\0{USERNAME}\0{SECRET}");
    format!(
        "AUTH PLAIN {}",
        base64::engine::general_purpose::STANDARD.encode(plain)
    )
}

#[tokio::test]
async fn mail_to_any_domain_goes_through_the_relay_over_starttls_with_the_login() {
    let world = world().await;
    let relay = fake_relay(RelayTls::StartTls, true).await;
    let id = queue(&world).await;
    worker(&world, &relay, RelayTls::StartTls, true)
        .run_once()
        .await;
    assert!(status_of(&world, id).await.starts_with("delivered"));
    let log = relay.log.lock().unwrap().clone();
    let tls_at = log
        .iter()
        .position(|line| line == "PLAIN STARTTLS")
        .unwrap();
    let login_at = log.iter().position(|line| *line == login_line()).unwrap();
    assert!(tls_at < login_at, "{log:?}");
    assert!(
        log.iter()
            .any(|line| line.eq_ignore_ascii_case("MAIL FROM:<alice@here.example>")),
        "{log:?}"
    );
    assert!(
        log.iter()
            .any(|line| line.eq_ignore_ascii_case("RCPT TO:<carol@nowhere.example>")),
        "{log:?}"
    );
    assert!(
        log.iter()
            .any(|line| line.starts_with("BODY ") && line.contains("Subject: relayed")),
        "{log:?}"
    );
}

#[tokio::test]
async fn a_relay_on_port_465_is_spoken_to_over_tls_from_the_start() {
    let world = world().await;
    let relay = fake_relay(RelayTls::Implicit, false).await;
    let id = queue(&world).await;
    worker(&world, &relay, RelayTls::Implicit, true)
        .run_once()
        .await;
    assert!(status_of(&world, id).await.starts_with("delivered"));
    assert!(relay.log.lock().unwrap().contains(&login_line()));
}

#[tokio::test]
async fn a_relay_without_starttls_never_gets_the_login_and_the_mail_waits() {
    let world = world().await;
    let relay = fake_relay(RelayTls::StartTls, false).await;
    let id = queue(&world).await;
    worker(&world, &relay, RelayTls::StartTls, true)
        .run_once()
        .await;
    let status = status_of(&world, id).await;
    assert!(
        status.starts_with("deferred") && status.contains("STARTTLS"),
        "{status}"
    );
    let log = relay.log.lock().unwrap().clone();
    assert!(!log.iter().any(|line| line.contains("AUTH")), "{log:?}");
}

#[tokio::test]
async fn a_relay_with_an_untrusted_certificate_gets_neither_login_nor_mail() {
    let world = world().await;
    let relay = fake_relay(RelayTls::StartTls, true).await;
    let id = queue(&world).await;
    worker(&world, &relay, RelayTls::StartTls, false)
        .run_once()
        .await;
    assert!(status_of(&world, id).await.starts_with("deferred"));
    let log = relay.log.lock().unwrap().clone();
    assert!(
        !log.iter()
            .any(|line| line.contains("AUTH") || line.starts_with("MAIL")),
        "{log:?}"
    );
}

fn plain_config(world: &World, relay: &FakeRelay) -> DeliveryConfig {
    let mut config = DeliveryConfig::new(
        "mx.here.example",
        Dns::fixture(world.records.clone()).unwrap(),
    );
    config.allow_local_addresses = true;
    config.connect_timeout = Duration::from_secs(5);
    config.command_timeout = Duration::from_secs(5);
    config.tls_roots = vec![relay.certificate.clone()];
    config.keys = Some(Arc::new(|sealed: &str| {
        sealed.strip_prefix("sealed:").map(str::to_owned)
    }));
    config
}

fn relay_at(relay: &FakeRelay, tls: RelayTls) -> Relay {
    Relay {
        host: "localhost".to_owned(),
        port: relay.port,
        tls,
        login: Some((USERNAME.to_owned(), SECRET.to_owned())),
    }
}

#[tokio::test]
async fn the_probe_signs_in_over_tls_and_sends_nothing() {
    let world = world().await;
    let relay = fake_relay(RelayTls::StartTls, true).await;
    probe(
        &plain_config(&world, &relay),
        &relay_at(&relay, RelayTls::StartTls),
    )
    .await
    .unwrap();
    let log = relay.log.lock().unwrap().clone();
    assert!(log.contains(&login_line()), "{log:?}");
    assert!(!log.iter().any(|line| line.starts_with("MAIL")), "{log:?}");
}

#[tokio::test]
async fn the_probe_says_why_a_relay_without_starttls_is_refused() {
    let world = world().await;
    let relay = fake_relay(RelayTls::StartTls, false).await;
    let error = probe(
        &plain_config(&world, &relay),
        &relay_at(&relay, RelayTls::StartTls),
    )
    .await
    .unwrap_err();
    assert!(error.contains("STARTTLS"), "{error}");
}

#[tokio::test]
async fn a_relay_stored_by_the_administrator_is_used_with_its_sealed_password() {
    let world = world().await;
    let relay = fake_relay(RelayTls::StartTls, true).await;
    world
        .cloud
        .mail
        .set_relay_settings(&RelaySettings {
            host: "localhost".to_owned(),
            port: relay.port,
            username: USERNAME.to_owned(),
            password_sealed: Some(format!("sealed:{SECRET}")),
        })
        .await
        .unwrap();
    let id = queue(&world).await;
    Worker::new(
        world.cloud.clone(),
        Arc::new(plain_config(&world, &relay)),
        shutdown_channel().1,
    )
    .run_once()
    .await;
    assert!(status_of(&world, id).await.starts_with("delivered"));
    assert!(relay.log.lock().unwrap().contains(&login_line()));
    world.cloud.mail.clear_relay_settings().await.unwrap();
    assert!(world.cloud.mail.relay_settings().await.unwrap().is_none());
}
