use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use smtp_proto::{AUTH_LOGIN, AUTH_PLAIN};

use super::Role;
use super::reply::{self, Reply};
use super::session::{Flow, Session};
use crate::auth::Denied;

impl Session {
    pub(super) async fn auth(&mut self, mechanism: u64, initial: &str) -> (Option<Reply>, Flow) {
        if let Some(refusal) = self.auth_gate() {
            return (Some(refusal), Flow::Continue);
        }
        let credentials = match mechanism {
            AUTH_PLAIN => self.plain(initial).await,
            AUTH_LOGIN => self.login(initial).await,
            _ => Err(Reply::new(504, "5.5.4", "Mechanism not supported")),
        };
        match credentials {
            Ok((login, secret)) => (Some(self.verify(&login, &secret).await), self.after_auth()),
            Err(refusal) => (Some(refusal), Flow::Continue),
        }
    }

    fn after_auth(&self) -> Flow {
        if self.closing {
            Flow::Close
        } else {
            Flow::Continue
        }
    }

    fn auth_gate(&self) -> Option<Reply> {
        if self.role != Role::Submission {
            return Some(Reply::new(
                503,
                "5.5.1",
                "Authentication is not available here",
            ));
        }
        if !self.conn.is_tls() {
            return Some(Reply::new(
                530,
                "5.7.0",
                "Must issue a STARTTLS command first",
            ));
        }
        if self.helo.is_none() || self.account.is_some() || self.tx.is_some() {
            return Some(reply::bad_sequence());
        }
        None
    }

    async fn challenge(&mut self, prompt: &str) -> Result<String, Reply> {
        let text = STANDARD.encode(prompt);
        self.conn
            .out()
            .extend_from_slice(format!("334 {text}\r\n").as_bytes());
        self.sasl_line().await
    }

    async fn sasl_line(&mut self) -> Result<String, Reply> {
        let line = self.next_raw_line().await.ok_or_else(|| {
            self.closing = true;
            Reply::new(421, "4.4.2", "Timeout during authentication")
        })?;
        let text = String::from_utf8_lossy(&line).trim_end().to_owned();
        if text == "*" {
            return Err(Reply::new(501, "5.0.0", "Authentication cancelled"));
        }
        Ok(text)
    }

    fn decode(text: &str) -> Result<Vec<u8>, Reply> {
        STANDARD
            .decode(text)
            .map_err(|_| Reply::new(501, "5.5.2", "Cannot decode the response"))
    }

    async fn plain(&mut self, initial: &str) -> Result<(String, String), Reply> {
        let response = if initial.is_empty() {
            self.challenge("").await?
        } else if initial == "=" {
            String::new()
        } else {
            initial.to_owned()
        };
        let bytes = Self::decode(&response)?;
        split_plain(&bytes)
    }

    async fn login(&mut self, initial: &str) -> Result<(String, String), Reply> {
        let user = if initial.is_empty() || initial == "=" {
            self.challenge("Username:").await?
        } else {
            initial.to_owned()
        };
        let login = String::from_utf8(Self::decode(&user)?).map_err(|_| reply::syntax())?;
        let secret = self.challenge("Password:").await?;
        let secret = String::from_utf8(Self::decode(&secret)?).map_err(|_| reply::syntax())?;
        Ok((login, secret))
    }

    async fn verify(&mut self, login: &str, secret: &str) -> Reply {
        match self
            .authenticator
            .authenticate(login, secret, self.peer.ip())
            .await
        {
            Ok(account) => {
                self.account = Some(account);
                Reply::new(235, "2.7.0", "Authentication successful")
            }
            Err(denied) => self.denied(&denied).await,
        }
    }

    async fn denied(&mut self, denied: &Denied) -> Reply {
        self.auth_failures += 1;
        let limits = self.limits().clone();
        self.server
            .guard
            .abuse(self.peer.ip(), limits.abuse_per_day, limits.ban);
        self.pause(limits.auth_failure_delay).await;
        if self.auth_failures >= limits.max_auth_failures {
            self.closing = true;
        }
        match denied {
            Denied::Credentials => Reply::new(535, "5.7.8", "Authentication credentials invalid"),
            Denied::Throttled | Denied::Unavailable => {
                Reply::new(454, "4.7.0", "Temporary authentication failure")
            }
        }
    }
}

pub(super) fn split_plain(bytes: &[u8]) -> Result<(String, String), Reply> {
    let mut parts = bytes.split(|byte| *byte == 0);
    let (Some(authzid), Some(login), Some(secret), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return Err(Reply::new(501, "5.5.2", "Malformed PLAIN response"));
    };
    let login = String::from_utf8(login.to_vec()).map_err(|_| reply::syntax())?;
    let secret = String::from_utf8(secret.to_vec()).map_err(|_| reply::syntax())?;
    if !authzid.is_empty() && authzid != login.as_bytes() {
        return Err(Reply::new(
            535,
            "5.7.8",
            "Authentication credentials invalid",
        ));
    }
    Ok((login, secret))
}
