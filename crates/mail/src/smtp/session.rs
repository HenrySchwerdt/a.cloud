use std::net::SocketAddr;
use std::time::{Duration, Instant};

use smtp_proto::{Error, Request};

use super::reply::{self, Reply};
use super::stream::{Conn, Fill, Stream};
use super::{Role, Server};
use crate::auth::{Account, Authenticator};

pub(super) enum Flow {
    Continue,
    Close,
}

pub(super) struct Recipient {
    pub address: String,
    pub local: Option<i64>,
}

pub(super) struct Transaction {
    pub from: String,
    pub recipients: Vec<Recipient>,
}

pub(super) struct Session {
    pub server: Server,
    pub role: Role,
    pub peer: SocketAddr,
    pub conn: Conn,
    pub helo: Option<String>,
    pub account: Option<Account>,
    pub tx: Option<Transaction>,
    pub bdat: Option<Vec<u8>>,
    pub messages: usize,
    pub rcpt_failures: usize,
    pub auth_failures: usize,
    pub deadline: Instant,
    pub closing: bool,
    pub authenticator: Authenticator,
}

enum Next {
    Line(Vec<u8>),
    Over,
    Gone,
}

impl Session {
    pub fn new(server: Server, role: Role, peer: SocketAddr, conn: Conn) -> Self {
        let limits = server.config.limits(role).clone();
        let authenticator = Authenticator::new(server.cloud.clone(), "smtp");
        Self {
            server,
            role,
            peer,
            conn,
            helo: None,
            account: None,
            tx: None,
            bdat: None,
            messages: 0,
            rcpt_failures: 0,
            auth_failures: 0,
            deadline: Instant::now() + limits.max_session,
            closing: false,
            authenticator,
        }
    }

    pub fn limits(&self) -> &super::Limits {
        self.server.config.limits(self.role)
    }

    pub fn wait(&self, base: Duration) -> Duration {
        base.min(self.deadline.saturating_duration_since(Instant::now()))
    }

    pub fn say(&mut self, reply: &Reply) {
        reply.write(self.conn.out());
    }

    pub async fn run(mut self) {
        let greeting = format!("{} ESMTP a.cloud", self.server.config.hostname);
        self.say(&Reply::new(220, "2.0.0", greeting));
        loop {
            if self.server.shutdown.is_requested() {
                self.say(&reply::shutting_down());
                break;
            }
            let line = match self.next_line().await {
                Next::Line(line) => line,
                Next::Over => {
                    self.say(&Reply::new(500, "5.5.2", "Line too long"));
                    break;
                }
                Next::Gone => break,
            };
            if !Self::is_clean(&line) {
                self.say(&Reply::new(
                    500,
                    "5.5.2",
                    "Bare line feed or carriage return",
                ));
                break;
            }
            let (answer, flow) = self.handle(&line).await;
            if let Some(answer) = answer {
                self.say(&answer);
            }
            if matches!(flow, Flow::Close) || self.closing {
                break;
            }
        }
        self.conn.close().await;
    }

    pub(super) fn is_clean(line: &[u8]) -> bool {
        line.ends_with(b"\r\n")
            && !line[..line.len() - 2]
                .iter()
                .any(|byte| *byte == b'\r' || *byte == b'\n')
    }

    pub async fn next_raw_line(&mut self) -> Option<Vec<u8>> {
        match self.next_line().await {
            Next::Line(line) => Some(line),
            Next::Over | Next::Gone => None,
        }
    }

    async fn next_line(&mut self) -> Next {
        loop {
            if let Some(at) = self.conn.pending().iter().position(|byte| *byte == b'\n') {
                if at + 1 > super::limits::MAX_LINE_BYTES {
                    return Next::Over;
                }
                let line = self.conn.pending()[..=at].to_vec();
                self.conn.consume(at + 1);
                return Next::Line(line);
            }
            if self.conn.pending().len() > super::limits::MAX_LINE_BYTES {
                return Next::Over;
            }
            let base = if self.helo.is_none() {
                self.limits().greeting_timeout
            } else {
                self.limits().command_timeout
            };
            let wait = self.wait(base);
            if wait.is_zero() {
                self.say(&Reply::new(421, "4.4.2", "Session time limit reached"));
                return Next::Gone;
            }
            let mut shutdown = self.server.shutdown.clone();
            let filled = tokio::select! {
                () = shutdown.wait() => {
                    self.say(&reply::shutting_down());
                    return Next::Gone;
                }
                filled = self.conn.fill(wait) => filled,
            };
            match filled {
                Fill::Data => {}
                Fill::TimedOut => {
                    self.say(&Reply::new(421, "4.4.2", "Timeout waiting for a command"));
                    return Next::Gone;
                }
                Fill::Closed | Fill::Failed => return Next::Gone,
            }
            if self.conn.received > self.limits().max_session_bytes {
                self.say(&Reply::new(
                    421,
                    "4.7.0",
                    "Transfer limit of the session reached",
                ));
                return Next::Gone;
            }
        }
    }

    async fn handle(&mut self, line: &[u8]) -> (Option<Reply>, Flow) {
        let has_arguments = line.len() > 8
            && line[..8].eq_ignore_ascii_case(b"STARTTLS")
            && line[8..].iter().any(|byte| !byte.is_ascii_whitespace());
        if has_arguments {
            return (Some(reply::syntax()), Flow::Continue);
        }
        let request = match Request::parse(&mut line.iter()) {
            Ok(request) => request.into_owned(),
            Err(error) => return (Some(Self::parse_error(&error)), Flow::Continue),
        };
        if self.bdat.is_some() && !matches!(request, Request::Bdat { .. } | Request::Quit) {
            self.reset();
            return (Some(reply::bad_sequence()), Flow::Continue);
        }
        self.dispatch(request).await
    }

    pub(super) fn parse_error(error: &Error) -> Reply {
        match error {
            Error::UnknownCommand => reply::unknown(),
            Error::InvalidSenderAddress => Reply::new(501, "5.1.7", "Invalid sender address"),
            Error::InvalidRecipientAddress => Reply::new(501, "5.1.3", "Invalid recipient address"),
            Error::UnsupportedParameter { .. } => {
                Reply::new(555, "5.5.4", "Parameter not supported")
            }
            Error::ResponseTooLong => Reply::new(500, "5.5.2", "Line too long"),
            _ => reply::syntax(),
        }
    }

    async fn dispatch(&mut self, request: Request<String>) -> (Option<Reply>, Flow) {
        let answer = match request {
            Request::Ehlo { host } => return (self.hello(&host, true), Flow::Continue),
            Request::Helo { host } => return (self.hello(&host, false), Flow::Continue),
            Request::Mail { from } => self.mail(from).await,
            Request::Rcpt { to } => self.rcpt(to).await,
            Request::Data => return self.data_command().await,
            Request::Bdat {
                chunk_size,
                is_last,
            } => return self.bdat_command(chunk_size, is_last).await,
            Request::Auth {
                mechanism,
                initial_response,
            } => return self.auth(mechanism, &initial_response).await,
            Request::StartTls => return self.starttls().await,
            Request::Rset => {
                self.reset();
                reply::ok()
            }
            Request::Noop { .. } => reply::ok(),
            Request::Quit => {
                return (Some(Reply::new(221, "2.0.0", "Bye")), Flow::Close);
            }
            _ => Reply::new(502, "5.5.1", "Command not implemented"),
        };
        (Some(answer), Flow::Continue)
    }

    pub fn reset(&mut self) {
        self.tx = None;
        self.bdat = None;
    }

    fn hello(&mut self, host: &str, extended: bool) -> Option<Reply> {
        let is_fqdn = host.contains('.') || host.starts_with('[');
        let is_valid =
            !host.is_empty() && host.len() <= 255 && host.bytes().all(|b| b.is_ascii_graphic());
        if !is_valid || (self.role == Role::Inbound && self.server.config.strict_helo && !is_fqdn) {
            return Some(reply::syntax());
        }
        self.reset();
        self.helo = Some(host.to_owned());
        if !extended {
            return Some(Reply::new(
                250,
                "2.0.0",
                self.server.config.hostname.clone(),
            ));
        }
        let lines = self.capabilities(host);
        super::reply::write_multiline(self.conn.out(), 250, &lines);
        None
    }

    fn capabilities(&self, host: &str) -> Vec<String> {
        let limits = self.limits();
        let mut lines = vec![
            format!("{} greets {}", self.server.config.hostname, host),
            "PIPELINING".to_owned(),
            format!("SIZE {}", limits.max_message_bytes),
            "8BITMIME".to_owned(),
            "ENHANCEDSTATUSCODES".to_owned(),
            "CHUNKING".to_owned(),
        ];
        if self.server.config.tls.is_some() && !self.conn.is_tls() {
            lines.push("STARTTLS".to_owned());
        }
        if self.role == Role::Submission && self.conn.is_tls() {
            lines.push("AUTH PLAIN LOGIN".to_owned());
        }
        lines
    }

    async fn starttls(&mut self) -> (Option<Reply>, Flow) {
        if self.conn.is_tls() {
            return (Some(reply::bad_sequence()), Flow::Continue);
        }
        let Some(acceptor) = self.server.config.tls.clone() else {
            return (
                Some(Reply::new(502, "5.5.1", "STARTTLS is not available")),
                Flow::Continue,
            );
        };
        if !self.conn.pending().is_empty() {
            return (
                Some(Reply::new(
                    554,
                    "5.5.0",
                    "Data received before the TLS handshake",
                )),
                Flow::Close,
            );
        }
        self.say(&Reply::new(220, "2.0.0", "Ready to start TLS"));
        if self.conn.flush().await.is_err() {
            return (None, Flow::Close);
        }
        let Some(Stream::Plain(socket)) = self.conn.stream.take() else {
            return (None, Flow::Close);
        };
        let timeout = self.limits().tls_timeout;
        match tokio::time::timeout(timeout, acceptor.accept(socket)).await {
            Ok(Ok(tls)) => {
                self.conn.stream = Some(Stream::Tls(Box::new(tls)));
                self.helo = None;
                self.account = None;
                self.reset();
                (None, Flow::Continue)
            }
            _ => (None, Flow::Close),
        }
    }

    pub async fn pause(&self, delay: Duration) {
        tokio::time::sleep(self.wait(delay)).await;
    }
}
