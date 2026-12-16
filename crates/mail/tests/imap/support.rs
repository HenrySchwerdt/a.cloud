use std::io;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::Arc;
use std::task::{Context, Poll};
use std::time::Duration;

use acloud_core::Cloud;
use acloud_core::mail::{AppendOptions, Appended, Role};
use acloud_core::users::{NewUser, UserUpdate};
use acloud_mail::imap::{ImapContext, Limits, TlsMode, serve};
use bytes::Bytes;
use rustls::ClientConfig;
use rustls::RootCertStore;
use rustls::crypto::aws_lc_rs;
use rustls::pki_types::{CertificateDer, ServerName};
use sqlx::PgPool;
use tempfile::TempDir;
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt, BufReader, ReadBuf};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::oneshot;
use tokio_rustls::TlsConnector;
use tokio_rustls::client::TlsStream;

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
    world.cloud.mail.mailbox_by_role(user, Role::Inbox).await.unwrap().id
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
        .append(user, mailbox, message(subject, "hello there"), AppendOptions::default())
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
    Certificate { der: generated.cert.der().clone(), cert_path, key_path, _dir: dir }
}

pub struct Server {
    pub addr: SocketAddr,
    pub ctx: ImapContext,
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
    let tls = acloud_mail::tls::server_config(&certificate.cert_path, &certificate.key_path).unwrap();
    let ctx = ImapContext::with_limits(world.cloud.clone(), tls, mode, limits);
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let (stop, stopped) = oneshot::channel::<()>();
    tokio::spawn(serve(listener, ctx.clone(), async move {
        let _ = stopped.await;
    }));
    Server { addr, ctx, certificate, stop: Some(stop) }
}

pub fn fast_limits() -> Limits {
    Limits { auth_failure_delay: Duration::ZERO, revocation_interval: Duration::from_millis(200), ..Limits::default() }
}

pub enum Wire {
    Plain(TcpStream),
    Tls(Box<TlsStream<TcpStream>>),
    Gone,
}

impl AsyncRead for Wire {
    fn poll_read(self: Pin<&mut Self>, cx: &mut Context<'_>, buf: &mut ReadBuf<'_>) -> Poll<io::Result<()>> {
        match self.get_mut() {
            Self::Plain(stream) => Pin::new(stream).poll_read(cx, buf),
            Self::Tls(stream) => Pin::new(stream.as_mut()).poll_read(cx, buf),
            Self::Gone => Poll::Ready(Err(io::ErrorKind::NotConnected.into())),
        }
    }
}

impl AsyncWrite for Wire {
    fn poll_write(self: Pin<&mut Self>, cx: &mut Context<'_>, buf: &[u8]) -> Poll<io::Result<usize>> {
        match self.get_mut() {
            Self::Plain(stream) => Pin::new(stream).poll_write(cx, buf),
            Self::Tls(stream) => Pin::new(stream.as_mut()).poll_write(cx, buf),
            Self::Gone => Poll::Ready(Err(io::ErrorKind::NotConnected.into())),
        }
    }

    fn poll_flush(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        match self.get_mut() {
            Self::Plain(stream) => Pin::new(stream).poll_flush(cx),
            Self::Tls(stream) => Pin::new(stream.as_mut()).poll_flush(cx),
            Self::Gone => Poll::Ready(Ok(())),
        }
    }

    fn poll_shutdown(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        match self.get_mut() {
            Self::Plain(stream) => Pin::new(stream).poll_shutdown(cx),
            Self::Tls(stream) => Pin::new(stream.as_mut()).poll_shutdown(cx),
            Self::Gone => Poll::Ready(Ok(())),
        }
    }
}

pub struct Client {
    pub reader: BufReader<Wire>,
    pub tag: u32,
    der: CertificateDer<'static>,
}

fn connector(der: &CertificateDer<'static>) -> TlsConnector {
    let mut roots = RootCertStore::empty();
    roots.add(der.clone()).unwrap();
    let config = ClientConfig::builder_with_provider(Arc::new(aws_lc_rs::default_provider()))
        .with_safe_default_protocol_versions()
        .unwrap()
        .with_root_certificates(roots)
        .with_no_client_auth();
    TlsConnector::from(Arc::new(config))
}

pub const WAIT: Duration = Duration::from_secs(10);

impl Client {
    pub async fn plain(server: &Server) -> Self {
        let tcp = TcpStream::connect(server.addr).await.unwrap();
        Self { reader: BufReader::new(Wire::Plain(tcp)), tag: 0, der: server.certificate.der.clone() }
    }

    pub async fn tls(server: &Server) -> Self {
        let mut client = Self::plain(server).await;
        client.upgrade().await;
        client
    }

    pub async fn upgrade(&mut self) {
        let Wire::Plain(tcp) = std::mem::replace(self.reader.get_mut(), Wire::Gone) else {
            panic!("not plain");
        };
        let name = ServerName::try_from("localhost").unwrap();
        let tls = connector(&self.der).connect(name, tcp).await.unwrap();
        self.reader = BufReader::new(Wire::Tls(Box::new(tls)));
    }

    pub async fn connect_with(addr: SocketAddr, der: CertificateDer<'static>) -> Self {
        let tcp = TcpStream::connect(addr).await.unwrap();
        let mut client = Self { reader: BufReader::new(Wire::Plain(tcp)), tag: 0, der };
        client.upgrade().await;
        let greeting = client.line().await;
        assert!(greeting.starts_with("* OK"), "{greeting}");
        client
    }

    pub async fn connect(server: &Server) -> Self {
        let mut client = Self::tls(server).await;
        let greeting = client.line().await;
        assert!(greeting.starts_with("* OK"), "{greeting}");
        client
    }

    pub async fn connect_plain(server: &Server) -> Self {
        let mut client = Self::plain(server).await;
        let greeting = client.line().await;
        assert!(greeting.starts_with("* OK"), "{greeting}");
        client
    }

    pub async fn login(server: &Server, user: &str, secret: &str) -> Self {
        let mut client = Self::connect(server).await;
        let reply = client.cmd(&format!("LOGIN {user} {secret}")).await;
        assert!(reply.ok(), "{}", reply.text);
        client
    }

    pub async fn write(&mut self, bytes: &[u8]) {
        self.reader.get_mut().write_all(bytes).await.unwrap();
        self.reader.get_mut().flush().await.unwrap();
    }

    pub async fn try_write(&mut self, bytes: &[u8]) -> bool {
        let wire = self.reader.get_mut();
        wire.write_all(bytes).await.is_ok() && wire.flush().await.is_ok()
    }

    pub async fn line(&mut self) -> String {
        let mut line = Vec::new();
        let read = tokio::time::timeout(WAIT, self.reader.read_until(b'\n', &mut line)).await.expect("timeout");
        assert!(read.unwrap() > 0, "connection closed");
        String::from_utf8_lossy(&line).into_owned()
    }

    pub async fn try_line(&mut self) -> Option<String> {
        let mut line = Vec::new();
        match tokio::time::timeout(WAIT, self.reader.read_until(b'\n', &mut line)).await {
            Ok(Ok(read)) if read > 0 => Some(String::from_utf8_lossy(&line).into_owned()),
            _ => None,
        }
    }

    pub async fn closed(&mut self) -> bool {
        let mut rest = Vec::new();
        matches!(tokio::time::timeout(WAIT, self.reader.read_to_end(&mut rest)).await, Ok(Ok(_)) | Ok(Err(_)))
    }

    pub fn next_tag(&mut self) -> String {
        self.tag += 1;
        format!("a{}", self.tag)
    }

    pub async fn cmd(&mut self, command: &str) -> Reply {
        let tag = self.next_tag();
        self.write(format!("{tag} {command}\r\n").as_bytes()).await;
        self.until(&tag).await
    }

    pub async fn until(&mut self, tag: &str) -> Reply {
        let mut text = String::new();
        let prefix = format!("{tag} ");
        loop {
            let mut line = Vec::new();
            let read = tokio::time::timeout(WAIT, self.reader.read_until(b'\n', &mut line)).await.expect("timeout");
            if read.unwrap() == 0 {
                return Reply { text, tagged: String::new(), closed: true };
            }
            let mut full = String::from_utf8_lossy(&line).into_owned();
            while let Some(size) = literal_size(&full) {
                let mut data = vec![0; size];
                tokio::time::timeout(WAIT, self.reader.read_exact(&mut data)).await.expect("timeout").unwrap();
                full.push_str(&String::from_utf8_lossy(&data));
                let mut rest = Vec::new();
                self.reader.read_until(b'\n', &mut rest).await.unwrap();
                full.push_str(&String::from_utf8_lossy(&rest));
            }
            if full.starts_with(&prefix) {
                return Reply { text, tagged: full.trim_end().to_owned(), closed: false };
            }
            text.push_str(&full);
        }
    }
}

fn literal_size(line: &str) -> Option<usize> {
    let trimmed = line.trim_end_matches(['\r', '\n']);
    let open = trimmed.rfind('{')?;
    let inner = trimmed[open + 1..].strip_suffix('}')?;
    inner.parse().ok()
}

pub struct Reply {
    pub text: String,
    pub tagged: String,
    pub closed: bool,
}

impl Reply {
    pub fn ok(&self) -> bool {
        self.tagged.split(' ').nth(1) == Some("OK")
    }

    pub fn no(&self) -> bool {
        self.tagged.split(' ').nth(1) == Some("NO")
    }

    pub fn bad(&self) -> bool {
        self.tagged.split(' ').nth(1) == Some("BAD")
    }

    pub fn lines(&self) -> Vec<&str> {
        self.text.lines().collect()
    }

    pub fn has(&self, needle: &str) -> bool {
        self.text.contains(needle) || self.tagged.contains(needle)
    }
}

pub async fn session(world: &World, server: &Server, name: &str) -> (i64, Client) {
    let id = user(world, name).await;
    let (_, secret) = token(world, id).await;
    let client = Client::login(server, name, &secret).await;
    (id, client)
}

impl Client {
    pub async fn append_raw(&mut self, mailbox: &str, flags: &str, body: &str) -> Reply {
        let tag = self.next_tag();
        let size = body.len();
        self.write(format!("{tag} APPEND {mailbox} {flags} {{{size}}}\r\n").as_bytes()).await;
        let cont = self.line().await;
        assert!(cont.starts_with('+'), "{cont}");
        self.write(format!("{body}\r\n").as_bytes()).await;
        self.until(&tag).await
    }

    pub async fn put(&mut self, mailbox: &str, subject: &str) -> Reply {
        let text = format!(
            "From: Ann <ann@sender.example>\r\nTo: bob@here.example\r\nSubject: {subject}\r\nMessage-ID: <{}@test.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\nhello there",
            acloud_core::secret::random_token(10).to_lowercase()
        );
        self.append_raw(mailbox, "", &text).await
    }
}
