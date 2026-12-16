#![expect(dead_code, clippy::expect_used)]

mod support;

use std::io::Read;
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

fn scratch(label: &str) -> PathBuf {
    std::env::temp_dir().join(format!("acloud-{label}-{}", laravel::str::random(10)))
}

fn command(database: &str, data: &PathBuf, port: u16, extra: &[(&str, &str)]) -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_acloud"));
    command
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .env_clear()
        .env("DATABASE_URL", database)
        .env("DATA_DIR", data)
        .env("APP_URL", "https://cloud.example.test")
        .env("PATH", std::env::var("PATH").unwrap_or_default())
        .env("MAIL_HOSTNAME", "mx.example.test")
        .env("MAIL_LISTEN_HOST", "127.0.0.1")
        .env("MAIL_SMTP_PORT", port.to_string())
        .envs(extra.iter().copied())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    command
}

fn free_port() -> u16 {
    std::net::TcpListener::bind("127.0.0.1:0")
        .expect("bind")
        .local_addr()
        .expect("address")
        .port()
}

fn greeting(port: u16) -> Option<String> {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok()?;
    let mut head = [0_u8; 3];
    stream.read_exact(&mut head).ok()?;
    Some(String::from_utf8_lossy(&head).into_owned())
}

fn wait_for_greeting(port: u16, child: &mut Child) -> bool {
    let deadline = Instant::now() + Duration::from_secs(60);
    while Instant::now() < deadline {
        if child.try_wait().expect("poll").is_some() {
            return false;
        }
        if greeting(port).as_deref() == Some("220") {
            return true;
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    false
}

#[tokio::test(flavor = "multi_thread")]
async fn sm_26_the_mail_command_exits_with_an_error_instead_of_serving_without_a_certificate() {
    let base = std::env::var("DATABASE_URL").expect("DATABASE_URL");
    let database = support::empty_database(&base).await.expect("database");
    let data = scratch("mail-no-cert");
    let missing = command(&database, &data, free_port(), &[]).arg("mail:serve").status();
    assert!(!missing.expect("run").success());
    let unreadable = command(
        &database,
        &data,
        free_port(),
        &[
            ("MAIL_TLS_CERT", "/nonexistent/cert.pem"),
            ("MAIL_TLS_KEY", "/nonexistent/key.pem"),
        ],
    )
    .arg("mail:serve")
    .status();
    assert!(!unreadable.expect("run").success());
}

#[tokio::test(flavor = "multi_thread")]
async fn the_mail_command_serves_smtp_answers_its_health_check_and_stops_cleanly_on_sigterm() {
    let base = std::env::var("DATABASE_URL").expect("DATABASE_URL");
    let database = support::empty_database(&base).await.expect("database");
    let data = scratch("mail-serve");
    let port = free_port();
    let off = [("MAIL_SUBMISSION_PORT", "0"), ("MAIL_SUBMISSIONS_PORT", "0")];
    let mut child = command(&database, &data, port, &off)
        .arg("mail:serve")
        .spawn()
        .expect("start");
    assert!(wait_for_greeting(port, &mut child), "no greeting");
    let health = command(&database, &data, port, &off)
        .arg("mail:healthcheck")
        .status()
        .expect("health");
    assert!(health.success());
    Command::new("kill")
        .args(["-TERM", &child.id().to_string()])
        .status()
        .expect("signal");
    let deadline = Instant::now() + Duration::from_secs(30);
    let status = loop {
        if let Some(status) = child.try_wait().expect("poll") {
            break status;
        }
        assert!(Instant::now() < deadline, "the command did not stop");
        std::thread::sleep(Duration::from_millis(100));
    };
    assert!(status.success());
}
