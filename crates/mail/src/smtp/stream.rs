use std::io;
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::time::timeout;
use tokio_rustls::server::TlsStream;

pub enum Stream {
    Plain(TcpStream),
    Tls(Box<TlsStream<TcpStream>>),
}

impl Stream {
    pub const fn is_tls(&self) -> bool {
        matches!(self, Self::Tls(_))
    }

    async fn read(&mut self, buffer: &mut Vec<u8>) -> io::Result<usize> {
        match self {
            Self::Plain(stream) => stream.read_buf(buffer).await,
            Self::Tls(stream) => stream.read_buf(buffer).await,
        }
    }

    async fn write(&mut self, data: &[u8]) -> io::Result<()> {
        match self {
            Self::Plain(stream) => {
                stream.write_all(data).await?;
                stream.flush().await
            }
            Self::Tls(stream) => {
                stream.write_all(data).await?;
                stream.flush().await
            }
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Fill {
    Data,
    Closed,
    TimedOut,
    Failed,
}

pub struct Conn {
    pub stream: Option<Stream>,
    input: Vec<u8>,
    start: usize,
    out: Vec<u8>,
    write_timeout: Duration,
    pub received: u64,
}

impl Conn {
    pub fn new(stream: Stream, write_timeout: Duration) -> Self {
        Self {
            stream: Some(stream),
            input: Vec::with_capacity(4096),
            start: 0,
            out: Vec::new(),
            write_timeout,
            received: 0,
        }
    }

    pub fn pending(&self) -> &[u8] {
        &self.input[self.start..]
    }

    pub fn consume(&mut self, count: usize) {
        self.start = (self.start + count).min(self.input.len());
        if self.start == self.input.len() {
            self.input.clear();
            self.start = 0;
        }
    }

    pub fn out(&mut self) -> &mut Vec<u8> {
        &mut self.out
    }

    pub fn is_tls(&self) -> bool {
        self.stream.as_ref().is_some_and(Stream::is_tls)
    }

    pub async fn flush(&mut self) -> io::Result<()> {
        if self.out.is_empty() {
            return Ok(());
        }
        let Some(stream) = self.stream.as_mut() else {
            return Err(io::ErrorKind::NotConnected.into());
        };
        let data = std::mem::take(&mut self.out);
        match timeout(self.write_timeout, stream.write(&data)).await {
            Ok(result) => result,
            Err(_) => Err(io::ErrorKind::TimedOut.into()),
        }
    }

    pub async fn fill(&mut self, wait: Duration) -> Fill {
        if self.flush().await.is_err() {
            return Fill::Failed;
        }
        let Some(stream) = self.stream.as_mut() else {
            return Fill::Closed;
        };
        let before = self.input.len();
        match timeout(wait, stream.read(&mut self.input)).await {
            Err(_) => Fill::TimedOut,
            Ok(Ok(0)) => Fill::Closed,
            Ok(Ok(_)) => {
                self.received += (self.input.len() - before) as u64;
                Fill::Data
            }
            Ok(Err(_)) => Fill::Failed,
        }
    }

    pub async fn close(&mut self) {
        let _ = self.flush().await;
        if let Some(Stream::Plain(stream)) = self.stream.as_mut() {
            let _ = stream.shutdown().await;
        }
        if let Some(Stream::Tls(stream)) = self.stream.as_mut() {
            let _ = stream.shutdown().await;
        }
        self.stream = None;
    }
}
