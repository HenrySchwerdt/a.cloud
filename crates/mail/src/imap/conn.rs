use std::io;
use std::sync::Arc;
use std::time::Duration;

use bytes::BytesMut;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::sync::{OwnedSemaphorePermit, Semaphore};
use tokio_rustls::TlsAcceptor;

use super::lex::{Budget, LexError, LineEnd, Tok, lex_line};
use super::limits::{Limits, MAX_TAG_BYTES};
use super::response::Reply;
use super::stream::Stream;

pub const LITERAL_UNIT: usize = 1024;

pub struct Conn {
    pub stream: Stream,
    pub rbuf: BytesMut,
    pub limits: Arc<Limits>,
    pub literal_pool: Arc<Semaphore>,
    scanned: usize,
}

#[derive(Debug)]
pub enum ReadError {
    Closed,
    Bye(&'static str),
}

pub struct RawRequest {
    pub tag: String,
    pub tokens: Vec<Tok>,
    pub permits: Vec<OwnedSemaphorePermit>,
}

pub enum Next {
    Request(RawRequest),
    Rejected { tag: Option<String>, reply: Reply },
}

impl From<io::Error> for ReadError {
    fn from(_: io::Error) -> Self {
        Self::Closed
    }
}

fn valid_tag(tag: &str) -> bool {
    !tag.is_empty()
        && tag.len() <= MAX_TAG_BYTES
        && !tag.starts_with('+')
        && tag.bytes().all(|b| {
            b.is_ascii_graphic()
                && !matches!(b, b'(' | b')' | b'{' | b'%' | b'*' | b'"' | b'\\' | b']')
        })
}

impl Conn {
    pub fn new(stream: Stream, limits: Arc<Limits>, literal_pool: Arc<Semaphore>) -> Self {
        Self {
            stream,
            rbuf: BytesMut::with_capacity(4096),
            limits,
            literal_pool,
            scanned: 0,
        }
    }

    pub async fn fill(&mut self) -> Result<(), ReadError> {
        let read = self.stream.read_buf(&mut self.rbuf).await?;
        if read == 0 {
            return Err(ReadError::Closed);
        }
        Ok(())
    }

    async fn fill_within(&mut self, wait: Duration) -> Result<(), ReadError> {
        match tokio::time::timeout(wait, self.fill()).await {
            Ok(outcome) => outcome,
            Err(_) => Err(ReadError::Bye("timeout")),
        }
    }

    pub fn take_line(&mut self, cap: usize) -> Result<Option<Vec<u8>>, ReadError> {
        let from = self.scanned.min(self.rbuf.len());
        if let Some(found) = self.rbuf[from..].iter().position(|&b| b == b'\n') {
            let end = from + found;
            let mut line = self.rbuf.split_to(end + 1).to_vec();
            self.scanned = 0;
            line.pop();
            if line.last() == Some(&b'\r') {
                line.pop();
            }
            if line.len() > cap {
                return Err(ReadError::Bye("line too long"));
            }
            return Ok(Some(line));
        }
        if self.rbuf.len() > cap {
            return Err(ReadError::Bye("line too long"));
        }
        self.scanned = self.rbuf.len();
        Ok(None)
    }

    pub async fn read_line(&mut self, cap: usize) -> Result<Vec<u8>, ReadError> {
        loop {
            if let Some(line) = self.take_line(cap)? {
                return Ok(line);
            }
            self.fill_within(self.limits.read_timeout).await?;
        }
    }

    async fn read_literal(&mut self, len: usize) -> Result<Vec<u8>, ReadError> {
        let mut data = Vec::new();
        while data.len() < len {
            if self.rbuf.is_empty() {
                self.fill_within(self.limits.read_timeout).await?;
            }
            let take = (len - data.len()).min(self.rbuf.len());
            data.extend_from_slice(&self.rbuf.split_to(take));
        }
        self.scanned = 0;
        Ok(data)
    }

    pub async fn send(&mut self, out: &mut Vec<u8>) -> io::Result<()> {
        if out.is_empty() {
            return Ok(());
        }
        let wait = self.limits.write_timeout;
        let write = async {
            self.stream.write_all(out).await?;
            self.stream.flush().await
        };
        let outcome = tokio::time::timeout(wait, write).await;
        out.clear();
        outcome.unwrap_or_else(|_| Err(io::ErrorKind::TimedOut.into()))
    }

    pub async fn upgrade(&mut self, acceptor: &TlsAcceptor) -> io::Result<()> {
        self.rbuf.clear();
        self.scanned = 0;
        let Stream::Plain(tcp) = std::mem::replace(&mut self.stream, Stream::Gone) else {
            return Err(io::ErrorKind::InvalidInput.into());
        };
        let tls = tokio::time::timeout(Duration::from_secs(10), acceptor.accept(tcp))
            .await
            .map_err(|_| io::Error::from(io::ErrorKind::TimedOut))??;
        self.stream = Stream::Tls(Box::new(tls));
        Ok(())
    }

    pub async fn read_request(&mut self, authenticated: bool) -> Result<Next, ReadError> {
        let limit = if authenticated {
            self.limits.request_bytes
        } else {
            self.limits.unauthenticated_request_bytes
        };
        let mut budget = Budget { remaining: limit };
        let mut tokens: Vec<Tok> = Vec::new();
        let mut permits = Vec::new();
        loop {
            let line = self.read_line(limit + 64).await?;
            let argument_max = self.limits.argument_bytes;
            match lex_line(&line, &mut tokens, &mut budget, argument_max) {
                Err(LexError::TooBig) => return Err(ReadError::Bye("request too large")),
                Err(LexError::Bad(text)) => {
                    if line.ends_with(b"+}") {
                        return Err(ReadError::Bye(text));
                    }
                    return Ok(rejected(&tokens, Reply::bad(text)));
                }
                Ok(LineEnd::Complete) => break,
                Ok(LineEnd::Literal { len, synchronising }) => {
                    let announced = Announced {
                        len,
                        synchronising,
                        authenticated,
                    };
                    if let Some(rejection) = self
                        .take_literal(announced, &mut tokens, &mut budget, &mut permits)
                        .await?
                    {
                        return Ok(rejection);
                    }
                }
            }
        }
        Ok(finish(tokens, permits))
    }

    async fn take_literal(
        &mut self,
        announced: Announced,
        tokens: &mut Vec<Tok>,
        budget: &mut Budget,
        permits: &mut Vec<OwnedSemaphorePermit>,
    ) -> Result<Option<Next>, ReadError> {
        let Announced {
            len,
            synchronising,
            authenticated,
        } = announced;
        let allowed = self.literal_allowance(tokens, authenticated, budget);
        let too_big =
            len > allowed || (!synchronising && len > self.limits.non_synchronising_literal_bytes);
        if too_big {
            if synchronising {
                return Ok(Some(rejected(
                    tokens,
                    Reply::no_code("TOOBIG", "literal too large"),
                )));
            }
            return Err(ReadError::Bye("literal too large"));
        }
        let units = u32::try_from(len.div_ceil(LITERAL_UNIT).max(1))
            .map_err(|_| ReadError::Bye("literal too large"))?;
        let Ok(permit) = Arc::clone(&self.literal_pool).try_acquire_many_owned(units) else {
            if synchronising {
                return Ok(Some(rejected(
                    tokens,
                    Reply::no_code("LIMIT", "server is busy, try again later"),
                )));
            }
            return Err(ReadError::Bye("server is busy"));
        };
        permits.push(permit);
        if synchronising {
            let mut ack = b"+ Ready for literal data\r\n".to_vec();
            self.send(&mut ack).await?;
        }
        let is_message = is_message_literal(tokens);
        let data = self.read_literal(len).await?;
        if !is_message {
            budget
                .charge(len)
                .map_err(|_| ReadError::Bye("request too large"))?;
        }
        tokens.push(Tok::Literal(data));
        Ok(None)
    }

    fn literal_allowance(&self, tokens: &[Tok], authenticated: bool, budget: &Budget) -> usize {
        if is_message_literal(tokens) {
            let used: usize = tokens
                .iter()
                .skip(3)
                .map(|tok| match tok {
                    Tok::Literal(bytes) => bytes.len(),
                    _ => 0,
                })
                .sum();
            self.limits.message_bytes.saturating_sub(used)
        } else if !authenticated {
            self.limits.unauthenticated_literal_bytes
        } else {
            budget
                .remaining
                .saturating_sub(super::limits::TOKEN_OVERHEAD)
        }
    }
}

fn is_message_literal(tokens: &[Tok]) -> bool {
    tokens.len() >= 3
        && matches!(&tokens[1], Tok::Atom(name) if name.eq_ignore_ascii_case("APPEND"))
}

fn rejected(tokens: &[Tok], reply: Reply) -> Next {
    let tag = match tokens.first() {
        Some(Tok::Atom(tag)) if valid_tag(tag) => Some(tag.clone()),
        _ => None,
    };
    Next::Rejected { tag, reply }
}

struct Announced {
    len: usize,
    synchronising: bool,
    authenticated: bool,
}

fn finish(tokens: Vec<Tok>, permits: Vec<OwnedSemaphorePermit>) -> Next {
    let mut tokens = tokens.into_iter();
    match tokens.next() {
        Some(Tok::Atom(tag)) if valid_tag(&tag) => Next::Request(RawRequest {
            tag,
            tokens: tokens.collect(),
            permits,
        }),
        _ => Next::Rejected {
            tag: None,
            reply: Reply::bad("invalid tag"),
        },
    }
}
