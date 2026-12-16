use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use rustls::pki_types::ServerName;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio_rustls::TlsConnector;
use tokio_rustls::client::TlsStream;

use crate::support::Certificate;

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

