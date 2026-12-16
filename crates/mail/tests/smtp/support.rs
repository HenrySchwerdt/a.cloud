use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use acloud_core::Cloud;
use acloud_core::users::NewUser;
use acloud_mail::smtp::{Config, Limits, Role, Server, Shutdown, shutdown_channel};
use acloud_mail::{Dns, Records};
use rustls::pki_types::{CertificateDer, ServerName};
use tempfile::TempDir;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;
use tokio_rustls::TlsConnector;
use tokio_rustls::client::TlsStream;

pub const TOKEN_NAME: &str = "mail client";

pub struct World {
    pub cloud: Cloud,
    pub url: String,
    pub _database: acloud_core::testing::TestDatabase,
    pub records: Arc<Records>,
    pub dir: TempDir,
    pub alice: i64,
    pub alice_token: String,
    pub bob: i64,
    pub bob_token: String,
}

pub async fn open_cloud(url: &str, data: &std::path::Path) -> Cloud {
    Cloud::open(&acloud_core::CloudConfig {
        database_url: url.to_owned(),
        data: data.to_path_buf(),
        max_connections: 8,
    })
    .await
    .unwrap()
}

pub async fn world() -> World {
    world_named("here.example", "alice", "bob").await
}

pub async fn world_named(domain_name: &str, first: &str, second: &str) -> World {
    let base = std::env::var("DATABASE_URL").unwrap();
    let database = acloud_core::testing::create_database(&base).await.unwrap();
    let url = database.url.clone();
    let dir = tempfile::tempdir().unwrap();
    let cloud = open_cloud(&url, dir.path()).await;
    let domain = cloud.mail.add_domain(domain_name).await.unwrap();
    let mut ids = Vec::new();
    cloud
        .users
        .create(NewUser {
            username: "root".to_owned(),
            display_name: "root".to_owned(),
            email: None,
            password: "correct horse battery".to_owned(),
            is_admin: true,
            quota_bytes: None,
        })
        .await
        .unwrap();
    for name in [first, second] {
        let user = cloud
            .users
            .create(NewUser {
                username: name.to_owned(),
                display_name: name.to_owned(),
                email: None,
                password: "correct horse battery".to_owned(),
                is_admin: false,
                quota_bytes: None,
            })
            .await
            .unwrap();
        cloud
            .mail
            .add_address(domain.id, name, user.id, acloud_core::mail::AddressKind::Primary)
            .await
            .unwrap();
        let (_, token) = cloud.tokens.issue(user.id, TOKEN_NAME).await.unwrap();
        ids.push((user.id, token));
    }
    World {
        cloud,
        url,
        _database: database,
        records: Arc::new(Records::closed()),
        dir,
        alice: ids[0].0,
        alice_token: ids[0].1.clone(),
        bob: ids[1].0,
        bob_token: ids[1].1.clone(),
    }
}

pub fn fast_limits(mut limits: Limits) -> Limits {
    limits.rcpt_failure_delay = Duration::from_millis(20);
    limits.auth_failure_delay = Duration::from_millis(20);
    limits.tls_timeout = Duration::from_secs(5);
    limits
}

#[derive(Clone)]
pub struct Certificate {
    pub der: CertificateDer<'static>,
    pub cert_path: std::path::PathBuf,
    pub key_path: std::path::PathBuf,
}

pub fn certificate(dir: &TempDir) -> Certificate {
    let generated = rcgen::generate_simple_self_signed(vec!["localhost".to_owned()]).unwrap();
    let cert_path = dir.path().join("cert.pem");
    let key_path = dir.path().join("key.pem");
    std::fs::write(&cert_path, generated.cert.pem()).unwrap();
    std::fs::write(&key_path, generated.signing_key.serialize_pem()).unwrap();
    Certificate {
        der: generated.cert.der().clone(),
        cert_path,
        key_path,
    }
}

pub struct Running {
    pub inbound: SocketAddr,
    pub submission: SocketAddr,
    pub implicit: SocketAddr,
    pub certificate: Certificate,
    pub stop: watch::Sender<bool>,
    pub shutdown: Shutdown,
    pub server: Server,
}

pub struct Tuning {
    pub inbound: Limits,
    pub submission: Limits,
}

impl Default for Tuning {
    fn default() -> Self {
        Self {
            inbound: fast_limits(Limits::inbound()),
            submission: fast_limits(Limits::submission()),
        }
    }
}

pub async fn start(world: &World, tuning: Tuning) -> Running {
    let certificate = certificate(&world.dir);
    let dns = Dns::fixture(Arc::clone(&world.records)).unwrap();
    let keys: acloud_mail::smtp::KeyOpener = Arc::new(|sealed| Some(sealed.to_owned()));
    let mut config = Config::new("mx.here.example", dns, keys);
    config.messages_per_hour = 100;
    config.tls = Some(acloud_mail::tls::acceptor(&certificate.cert_path, &certificate.key_path).unwrap());
    config.inbound = tuning.inbound;
    config.submission = tuning.submission;
    let (stop, shutdown) = shutdown_channel();
    let server = Server::new(world.cloud.clone(), Arc::new(config), shutdown.clone());
    let inbound = spawn(&server, Role::Inbound, false).await;
    let submission = spawn(&server, Role::Submission, false).await;
    let implicit = spawn(&server, Role::Submission, true).await;
    Running {
        inbound,
        submission,
        implicit,
        certificate,
        stop,
        shutdown,
        server,
    }
}

async fn spawn(server: &Server, role: Role, implicit: bool) -> SocketAddr {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let server = server.clone();
    tokio::spawn(async move {
        let _ = server.serve(listener, role, implicit).await;
    });
    address
}

pub enum Wire {
    Plain(TcpStream),
    Tls(Box<TlsStream<TcpStream>>),
}

pub struct Client {
    pub wire: Option<Wire>,
    pub buffer: Vec<u8>,
}

pub fn connector(certificate: &Certificate) -> TlsConnector {
    let mut roots = rustls::RootCertStore::empty();
    roots.add(certificate.der.clone()).unwrap();
    let provider = Arc::new(rustls::crypto::aws_lc_rs::default_provider());
    let config = rustls::ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .unwrap()
        .with_root_certificates(roots)
        .with_no_client_auth();
    TlsConnector::from(Arc::new(config))
}

impl Client {
    pub async fn connect(address: SocketAddr) -> Self {
        let stream = TcpStream::connect(address).await.unwrap();
        Self {
            wire: Some(Wire::Plain(stream)),
            buffer: Vec::new(),
        }
    }

    pub async fn connect_tls(address: SocketAddr, certificate: &Certificate) -> Self {
        let stream = TcpStream::connect(address).await.unwrap();
        let name = ServerName::try_from("localhost").unwrap();
        let tls = connector(certificate).connect(name, stream).await.unwrap();
        Self {
            wire: Some(Wire::Tls(Box::new(tls))),
            buffer: Vec::new(),
        }
    }

    pub async fn upgrade(&mut self, certificate: &Certificate) {
        let Some(Wire::Plain(stream)) = self.wire.take() else {
            return;
        };
        let name = ServerName::try_from("localhost").unwrap();
        let tls = connector(certificate).connect(name, stream).await.unwrap();
        self.wire = Some(Wire::Tls(Box::new(tls)));
        self.buffer.clear();
    }

    pub async fn send(&mut self, data: impl AsRef<[u8]>) {
        match self.wire.as_mut().unwrap() {
            Wire::Plain(stream) => stream.write_all(data.as_ref()).await.unwrap(),
            Wire::Tls(stream) => stream.write_all(data.as_ref()).await.unwrap(),
        }
    }

    pub async fn send_ignoring_errors(&mut self, data: impl AsRef<[u8]>) {
        let _ = match self.wire.as_mut().unwrap() {
            Wire::Plain(stream) => stream.write_all(data.as_ref()).await,
            Wire::Tls(stream) => stream.write_all(data.as_ref()).await,
        };
    }

    pub async fn send_chunked(&mut self, data: &[u8], size: usize) {
        for piece in data.chunks(size) {
            self.send(piece).await;
            tokio::time::sleep(Duration::from_millis(1)).await;
        }
    }

    async fn read_some(&mut self) -> usize {
        let mut chunk = [0_u8; 4096];
        let wire = self.wire.as_mut().unwrap();
        let read = async {
            match wire {
                Wire::Plain(stream) => stream.read(&mut chunk).await,
                Wire::Tls(stream) => stream.read(&mut chunk).await,
            }
        };
        let count = tokio::time::timeout(Duration::from_secs(10), read)
            .await
            .unwrap()
            .unwrap_or(0);
        self.buffer.extend_from_slice(&chunk[..count]);
        count
    }

    pub async fn line(&mut self) -> Option<String> {
        loop {
            if let Some(at) = self.buffer.iter().position(|b| *b == b'\n') {
                let line: Vec<u8> = self.buffer.drain(..=at).collect();
                return Some(String::from_utf8_lossy(&line).trim_end().to_owned());
            }
            if self.read_some().await == 0 {
                return None;
            }
        }
    }

    pub async fn reply(&mut self) -> (u16, String) {
        let mut text = String::new();
        loop {
            let Some(line) = self.line().await else {
                return (0, text);
            };
            text.push_str(&line);
            text.push('\n');
            let code = line.get(..3).and_then(|c| c.parse().ok()).unwrap_or(0);
            if line.as_bytes().get(3) != Some(&b'-') {
                return (code, text);
            }
        }
    }

    pub async fn cmd(&mut self, command: &str) -> (u16, String) {
        self.send(format!("{command}\r\n")).await;
        self.reply().await
    }

    pub async fn expect(&mut self, command: &str, code: u16) -> String {
        let (got, text) = self.cmd(command).await;
        assert_eq!(got, code, "{command} answered {text}");
        text
    }

    pub async fn closed(&mut self) -> bool {
        self.buffer.clear();
        loop {
            if self.read_some().await == 0 {
                return true;
            }
            self.buffer.clear();
        }
    }

    pub async fn greeting(address: SocketAddr) -> Self {
        let mut client = Self::connect(address).await;
        let (code, _) = client.reply().await;
        assert_eq!(code, 220);
        client
    }

    pub async fn ehlo(&mut self) -> String {
        self.expect("EHLO client.example", 250).await
    }
}

pub fn message(from: &str, to: &str, subject: &str) -> String {
    format!(
        "From: {from}\r\nTo: {to}\r\nSubject: {subject}\r\nMessage-ID: <{subject}@client.example>\r\nDate: Mon, 14 Dec 2026 10:00:00 +0000\r\n\r\nhello world\r\n"
    )
}

pub async fn deliver(client: &mut Client, from: &str, to: &str, body: &str) -> (u16, String) {
    client.expect(&format!("MAIL FROM:<{from}>"), 250).await;
    client.expect(&format!("RCPT TO:<{to}>"), 250).await;
    client.expect("DATA", 354).await;
    client.send(format!("{body}.\r\n")).await;
    client.reply().await
}

pub async fn token_login(client: &mut Client, login: &str, secret: &str) -> (u16, String) {
    use base64::Engine;
    let plain = base64::engine::general_purpose::STANDARD
        .encode(format!("\0{login}\0{secret}"));
    client.cmd(&format!("AUTH PLAIN {plain}")).await
}

pub async fn messages(world: &World, user: i64) -> Vec<acloud_core::mail::MailboxMessage> {
    world
        .cloud
        .mail
        .search(user, None, &acloud_core::mail::Query::default())
        .await
        .unwrap()
}

pub async fn raw_of(world: &World, found: &acloud_core::mail::MailboxMessage) -> Vec<u8> {
    use futures_util::TryStreamExt;
    let stream = world
        .cloud
        .files
        .blobs()
        .read(&found.blob, 0, u64::MAX)
        .await
        .unwrap();
    let chunks: Vec<bytes::Bytes> = stream.try_collect().await.unwrap();
    chunks.concat()
}

pub async fn open_transaction(running: &Running, from: &str, to: &str) -> Client {
    let mut client = Client::greeting(running.inbound).await;
    client.ehlo().await;
    client.expect(&format!("MAIL FROM:<{from}>"), 250).await;
    client.expect(&format!("RCPT TO:<{to}>"), 250).await;
    client.expect("DATA", 354).await;
    client
}


pub enum Door {
    Inbound,
    Starttls,
    Implicit,
}

pub async fn submission(running: &Running, world: &World, who: &str) -> Client {
    let mut client = Client::connect(running.submission).await;
    assert_eq!(client.reply().await.0, 220);
    client.ehlo().await;
    client.expect("STARTTLS", 220).await;
    client.upgrade(&running.certificate).await;
    client.ehlo().await;
    let secret = if who == "bob" { &world.bob_token } else { &world.alice_token };
    let (code, text) = token_login(&mut client, who, secret).await;
    assert_eq!(code, 235, "{text}");
    client
}

pub async fn submission_implicit(running: &Running, world: &World, who: &str) -> Client {
    let mut client = Client::connect_tls(running.implicit, &running.certificate).await;
    assert_eq!(client.reply().await.0, 220);
    client.ehlo().await;
    let secret = if who == "bob" { &world.bob_token } else { &world.alice_token };
    assert_eq!(token_login(&mut client, who, secret).await.0, 235);
    client
}

pub async fn audit_count(world: &World, action: &str) -> usize {
    let filter = acloud_core::identity::AuditFilter {
        action: Some(action.to_owned()),
        ..Default::default()
    };
    world.cloud.identity.audit.search(&filter, 1000).await.unwrap().len()
}

pub struct DkimFixture {
    pub pem: String,
    pub record: String,
}

pub fn dkim_fixture() -> DkimFixture {
    use base64::Engine;
    let pair = mail_auth::dkim::generate::DkimKeyPair::generate_rsa(1024).unwrap();
    let body = base64::engine::general_purpose::STANDARD.encode(pair.private_key());
    let mut pem = String::from("-----BEGIN RSA PRIVATE KEY-----\n");
    for line in body.as_bytes().chunks(64) {
        pem.push_str(std::str::from_utf8(line).unwrap());
        pem.push('\n');
    }
    pem.push_str("-----END RSA PRIVATE KEY-----\n");
    DkimFixture {
        pem,
        record: format!("v=DKIM1; k=rsa; p={}", pair.encoded_public_key()),
    }
}

pub fn sign(fixture: &DkimFixture, domain: &str, selector: &str, message: &str, partial: bool) -> String {
    use mail_auth::crypto::{RsaKey, Sha256};
    use mail_auth::dkim::DkimSigner;
    use mail_auth::headers::HeaderWriter;
    let der = rustls_pemfile::private_key(&mut fixture.pem.as_bytes()).unwrap().unwrap();
    let key = RsaKey::<Sha256>::from_key_der(der).unwrap();
    let signature = DkimSigner::from_key(key)
        .domain(domain)
        .selector(selector)
        .headers(["From", "To", "Subject", "Date", "Message-ID"])
        .body_length(partial)
        .sign(message.as_bytes())
        .unwrap();
    format!("{}{}", signature.to_header(), message)
}
