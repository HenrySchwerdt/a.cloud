use std::io;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use acloud_core::identity::AuditFilter;
use acloud_mail::imap::{Limits, TlsMode};
use sqlx::PgPool;
use tracing_subscriber::fmt::MakeWriter;

use crate::client::Client;
use crate::support::{administrator, disable, start_with, token, user, world};

#[derive(Clone, Default)]
struct Captured(Arc<Mutex<Vec<u8>>>);

struct Sink(Arc<Mutex<Vec<u8>>>);

impl io::Write for Sink {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(bytes);
        Ok(bytes.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

impl<'a> MakeWriter<'a> for Captured {
    type Writer = Sink;

    fn make_writer(&'a self) -> Sink {
        Sink(Arc::clone(&self.0))
    }
}

fn patient() -> Limits {
    Limits {
        auth_failure_delay: Duration::ZERO,
        auth_failures: 1000,
        ..Limits::default()
    }
}

fn median(mut samples: Vec<Duration>) -> Duration {
    samples.sort();
    samples[samples.len() / 2]
}

#[sqlx::test(migrations = "../core/migrations")]
async fn au_20_au_30_unknown_wrong_and_disabled_logins_look_the_same(db: PgPool) {
    let w = world(db);
    administrator(&w).await;
    let server = start_with(&w, TlsMode::Implicit, patient()).await;
    let wrong = "w".repeat(72);
    let mut ids = Vec::new();
    for n in 0..10 {
        ids.push((user(&w, &format!("known{n}")).await, format!("known{n}")));
        ids.push((user(&w, &format!("off{n}")).await, format!("off{n}")));
    }
    let mut secrets = Vec::new();
    for (id, name) in &ids {
        if name.starts_with("off") {
            secrets.push(token(&w, *id).await.1);
            disable(&w, *id).await;
        } else {
            secrets.push(wrong.clone());
        }
    }
    let mut client = Client::connect(&server).await;
    let mut unknown = Vec::new();
    let mut mismatched = Vec::new();
    let mut disabled = Vec::new();
    let mut texts = Vec::new();
    for round in 0..10 {
        for (group, name, secret) in [
            (0, format!("nobody{round}"), wrong.clone()),
            (1, ids[round * 2].1.clone(), secrets[round * 2].clone()),
            (
                2,
                ids[round * 2 + 1].1.clone(),
                secrets[round * 2 + 1].clone(),
            ),
        ] {
            let started = Instant::now();
            let reply = client.cmd(&format!("LOGIN {name} {secret}")).await;
            let took = started.elapsed();
            let text = reply.tagged.splitn(3, ' ').nth(2).unwrap().to_owned();
            texts.push(text);
            [&mut unknown, &mut mismatched, &mut disabled][group].push(took);
        }
    }

    assert!(texts.windows(2).all(|pair| pair[0] == pair[1]), "{texts:?}");
    let medians = [median(unknown), median(mismatched), median(disabled)];
    let (low, high) = (medians.iter().min().unwrap(), medians.iter().max().unwrap());
    assert!(*high < *low * 3 + Duration::from_millis(5), "{medians:?}");
}

#[test]
fn au_30_no_secret_is_compared_with_an_operator_in_the_mail_crate() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let mut stack = vec![root];
    let mut hits = Vec::new();
    while let Some(dir) = stack.pop() {
        for entry in std::fs::read_dir(dir).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                stack.push(path);
            } else if path.extension().is_some_and(|e| e == "rs") {
                for (number, line) in std::fs::read_to_string(&path).unwrap().lines().enumerate() {
                    let lowered = line.to_lowercase();
                    let compares = lowered.contains("==") || lowered.contains("!=");
                    let secret = ["secret", "password", "token_hash", "digest"]
                        .iter()
                        .any(|w| lowered.contains(w));
                    if compares && secret {
                        hits.push(format!("{}:{}: {line}", path.display(), number + 1));
                    }
                }
            }
        }
    }
    assert!(hits.is_empty(), "{hits:#?}");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn au_31_no_credential_token_or_message_text_reaches_logs_or_audit_rows(db: PgPool) {
    let captured = Captured::default();
    let subscriber = tracing_subscriber::fmt()
        .with_max_level(tracing::Level::TRACE)
        .with_writer(captured.clone())
        .with_ansi(false)
        .finish();
    let _guard = tracing::subscriber::set_default(subscriber);
    let w = world(db);
    let ann = user(&w, "ann").await;
    let secret = token(&w, ann).await.1;
    let server = start_with(&w, TlsMode::Implicit, patient()).await;
    let password = "S3cr3t-PW-marker";
    let body_marker = "BODY-marker-7f3a";

    let mut client = Client::connect(&server).await;
    assert!(client.cmd(&format!("LOGIN ann {password}")).await.no());
    assert!(client.cmd(&format!("LOGIN ann {secret}")).await.ok());
    assert!(
        client
            .append_raw(
                "INBOX",
                "",
                &format!("Subject: {body_marker}\r\n\r\n{body_marker}")
            )
            .await
            .ok()
    );
    assert!(client.select("INBOX").await.ok());
    assert!(client.cmd(&format!("SEARCH TEXT {body_marker}")).await.ok());
    assert!(client.cmd("FETCH 1 BODY[]").await.ok());
    assert!(client.cmd("LOGOUT").await.has("BYE"));

    let logs = String::from_utf8_lossy(&captured.0.lock().unwrap()).into_owned();
    let events = w
        .cloud
        .identity
        .audit
        .search(&AuditFilter::default(), 200)
        .await
        .unwrap();
    let audit = format!("{events:?}");
    for marker in [password, secret.as_str(), body_marker] {
        assert!(!logs.contains(marker), "{marker} leaked into the logs");
        assert!(
            !audit.contains(marker),
            "{marker} leaked into the audit rows"
        );
    }
}
