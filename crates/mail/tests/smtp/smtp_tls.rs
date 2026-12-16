use std::time::Duration;

use crate::support::{Client, Tuning, audit_count, messages, start, token_login, world};

async fn submission_plain(addr: std::net::SocketAddr) -> Client {
    let mut client = Client::greeting(addr).await;
    client.ehlo().await;
    client
}

#[tokio::test]
async fn sm_20_bytes_sent_together_with_starttls_are_never_interpreted() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    for payload in [
        "STARTTLS\r\nMAIL FROM:<x@elsewhere.example>\r\n",
        "STARTTLS\r\nRCPT TO:<alice@here.example>\r\n",
        "STARTTLS\r\nAUTH PLAIN AGFsaWNlAHg=\r\n",
    ] {
        let mut client = submission_plain(running.submission).await;
        client.send(payload).await;
        let (code, text) = client.reply().await;
        assert!(
            code != 250 && !text.contains("235"),
            "{payload:?} answered {text}"
        );
        assert!(client.closed().await);
    }
}

#[tokio::test]
async fn sm_20_plaintext_after_the_220_breaks_the_handshake_instead_of_running() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = submission_plain(running.inbound).await;
    client.expect("STARTTLS", 220).await;
    client.send("MAIL FROM:<x@elsewhere.example>\r\n").await;
    assert!(client.closed().await);
    assert!(messages(&world, world.alice).await.is_empty());
}

#[tokio::test]
async fn sm_21_submission_refuses_everything_before_starttls_and_checks_no_credentials() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = submission_plain(running.submission).await;
    let ehlo = client.ehlo().await;
    assert!(!ehlo.contains("AUTH"));
    assert!(ehlo.contains("STARTTLS"));
    for command in [
        "MAIL FROM:<alice@here.example>",
        "RCPT TO:<bob@here.example>",
        "DATA",
    ] {
        let (code, text) = client.cmd(command).await;
        assert_eq!(code, 530, "{command}: {text}");
        assert!(text.contains("5.7.0"));
    }
    let (code, _) = token_login(&mut client, "alice", &world.alice_token).await;
    assert_eq!(code, 530);
    assert_eq!(audit_count(&world, "mail.smtp.login").await, 0);
}

#[tokio::test]
async fn sm_22_and_sm_23_starttls_twice_is_refused_and_ehlo_after_the_handshake_offers_auth() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = submission_plain(running.submission).await;
    assert_eq!(client.cmd("STARTTLS now").await.0, 501);
    client.expect("STARTTLS", 220).await;
    client.upgrade(&running.certificate).await;
    assert_eq!(client.cmd("STARTTLS").await.0, 503);
    let ehlo = client.ehlo().await;
    assert!(ehlo.contains("AUTH PLAIN LOGIN"));
    assert!(!ehlo.contains("STARTTLS"));
}

#[tokio::test]
async fn sm_04_session_state_does_not_survive_the_handshake() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut client = submission_plain(running.inbound).await;
    client.expect("MAIL FROM:<x@elsewhere.example>", 250).await;
    client.expect("STARTTLS", 220).await;
    client.upgrade(&running.certificate).await;
    assert_eq!(client.cmd("RCPT TO:<alice@here.example>").await.0, 503);
    assert_eq!(client.cmd("MAIL FROM:<x@elsewhere.example>").await.0, 503);
    client.ehlo().await;
    assert_eq!(client.cmd("RCPT TO:<alice@here.example>").await.0, 503);
}

#[tokio::test]
async fn sm_24_a_client_that_never_finishes_the_handshake_is_dropped() {
    let world = world().await;
    let mut tuning = Tuning::default();
    tuning.submission.tls_timeout = Duration::from_millis(300);
    let running = start(&world, tuning).await;
    let mut client = Client::connect(running.implicit).await;
    assert!(client.closed().await);
}

#[tokio::test]
async fn sm_26_a_missing_certificate_never_produces_a_plaintext_listener() {
    let directory = tempfile::tempdir().unwrap();
    let missing = directory.path().join("absent.pem");
    assert!(acloud_mail::tls::acceptor(&missing, &missing).is_err());
    let empty = directory.path().join("empty.pem");
    std::fs::write(&empty, "").unwrap();
    assert!(acloud_mail::tls::acceptor(&empty, &empty).is_err());
}

#[tokio::test]
async fn shutdown_tells_idle_sessions_goodbye_and_closes_the_listeners() {
    let world = world().await;
    let running = start(&world, Tuning::default()).await;
    let mut idle = Client::greeting(running.inbound).await;
    idle.ehlo().await;
    running.stop.send(true).unwrap();
    let (code, text) = idle.reply().await;
    assert_eq!(code, 421, "{text}");
    assert!(idle.closed().await);
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert!(running.shutdown.is_requested());
    assert!(
        tokio::net::TcpStream::connect(running.inbound)
            .await
            .is_err()
    );
    drop(running.server);
}
