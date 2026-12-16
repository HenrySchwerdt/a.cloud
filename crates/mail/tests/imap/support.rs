use std::net::SocketAddr;
use std::path::PathBuf;
use std::time::Duration;

use acloud_core::Cloud;
use acloud_core::mail::{AppendOptions, Appended, Role};
use acloud_core::users::{NewUser, UserUpdate};
use acloud_mail::imap::{ImapContext, Limits, TlsMode, serve};
use bytes::Bytes;
use rustls::pki_types::CertificateDer;
use sqlx::PgPool;
use tempfile::TempDir;
use tokio::net::TcpListener;
use tokio::sync::oneshot;

pub const PASSWORD: &str = "correct horse battery";

pub struct World {
    pub cloud: Cloud,
    pub db: PgPool,
    pub dir: TempDir,
}

pub fn world(db: PgPool) -> World {
    let dir = tempfile::tempdir().unwrap();
    let cloud = Cloud::with_pool(db.clone(), dir.path()).unwrap();
    World { cloud, db, dir }
}

pub async fn user(world: &World, username: &str) -> i64 {
    world
        .cloud
        .users
        .create(NewUser {
            username: username.to_owned(),
            display_name: username.to_owned(),
            email: None,
            password: PASSWORD.to_owned(),
            is_admin: false,
            quota_bytes: None,
        })
        .await
        .unwrap()
        .id
}

pub async fn administrator(world: &World) {
    world
        .cloud
        .users
        .create_first_admin(NewUser {
            username: "root".to_owned(),
            display_name: "root".to_owned(),
            email: None,
            password: PASSWORD.to_owned(),
            is_admin: true,
            quota_bytes: None,
        })
        .await
        .unwrap();
}

pub async fn disable(world: &World, id: i64) {
    let found = world.cloud.users.find(id).await.unwrap();
    let update = UserUpdate {
        display_name: found.display_name,
        email: found.email,
        is_admin: found.is_admin,
        is_disabled: true,
        quota_bytes: found.quota_bytes,
    };
    world.cloud.users.update(id, &update).await.unwrap();
}

pub async fn token(world: &World, user: i64) -> (i64, String) {
    let (token, secret) = world.cloud.tokens.issue(user, "mail").await.unwrap();
    (token.id, secret)
}

pub async fn inbox(world: &World, user: i64) -> i64 {
    world
        .cloud
        .mail
        .mailbox_by_role(user, Role::Inbox)
        .await
        .unwrap()
        .id
}

pub fn message(subject: &str, body: &str) -> Bytes {
    Bytes::from(format!(
        "From: Ann <ann@sender.example>\r\nTo: bob@here.example\r\nSubject: {subject}\r\nMessage-ID: <{}@test.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\n{body}\r\n",
        acloud_core::secret::random_token(10).to_lowercase()
    ))
}

pub async fn deliver(world: &World, user: i64, subject: &str) -> Appended {
    let mailbox = inbox(world, user).await;
    world
        .cloud
        .mail
        .append(
            user,
            mailbox,
            message(subject, "hello there"),
            AppendOptions::default(),
        )
        .await
        .unwrap()
}

pub struct Certificate {
    pub der: CertificateDer<'static>,
    pub cert_path: PathBuf,
    pub key_path: PathBuf,
    pub _dir: TempDir,
}

pub fn certificate() -> Certificate {
    let generated = rcgen::generate_simple_self_signed(vec!["localhost".to_owned()]).unwrap();
    let dir = tempfile::tempdir().unwrap();
    let cert_path = dir.path().join("cert.pem");
    let key_path = dir.path().join("key.pem");
    std::fs::write(&cert_path, generated.cert.pem()).unwrap();
    std::fs::write(&key_path, generated.signing_key.serialize_pem()).unwrap();
    Certificate {
        der: generated.cert.der().clone(),
        cert_path,
        key_path,
        _dir: dir,
    }
}

pub struct Server {
    pub addr: SocketAddr,
    pub certificate: Certificate,
    stop: Option<oneshot::Sender<()>>,
}

impl Drop for Server {
    fn drop(&mut self) {
        if let Some(stop) = self.stop.take() {
            let _ = stop.send(());
        }
    }
}

pub async fn start(world: &World, mode: TlsMode) -> Server {
    start_with(world, mode, Limits::default()).await
}

pub async fn start_with(world: &World, mode: TlsMode, limits: Limits) -> Server {
    let certificate = certificate();
    let tls =
        acloud_mail::tls::server_config(&certificate.cert_path, &certificate.key_path).unwrap();
    let ctx = ImapContext::with_limits(world.cloud.clone(), tls, mode, limits);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let (stop, stopped) = oneshot::channel::<()>();
    tokio::spawn(serve(listener, ctx.clone(), async move {
        let _ = stopped.await;
    }));
    Server {
        addr,
        certificate,
        stop: Some(stop),
    }
}

pub fn fast_limits() -> Limits {
    Limits {
        auth_failure_delay: Duration::ZERO,
        revocation_interval: Duration::from_millis(200),
        ..Limits::default()
    }
}

pub async fn session(world: &World, server: &Server, name: &str) -> (i64, Client) {
    let id = user(world, name).await;
    let secret = token(world, id).await.1;
    (id, Client::login(server, name, &secret).await)
}

pub use crate::client::Client;
