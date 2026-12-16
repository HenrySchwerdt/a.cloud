use std::time::Duration;

use base64::Engine as _;

use super::connection::{Account, Connection, Handled, Stop};
use super::context::TlsMode;
use super::limits::MAX_AUTH_LINE;
use super::quirks;
use super::response::{Reply, string, untagged};

impl Connection {
    pub fn capability_text(&self) -> String {
        let tls = self.conn.stream.is_tls();
        let mut caps = vec!["IMAP4rev1".to_owned(), "IMAP4rev2".to_owned()];
        if self.account.is_none() {
            if !tls && self.ctx.mode == TlsMode::StartTls {
                caps.push("STARTTLS".to_owned());
                caps.push("LOGINDISABLED".to_owned());
            } else {
                caps.push("AUTH=PLAIN".to_owned());
            }
        }
        for name in [
            "SASL-IR",
            "ID",
            "ENABLE",
            "IDLE",
            "NAMESPACE",
            "UIDPLUS",
            "MOVE",
            "CONDSTORE",
            "QRESYNC",
            "LITERAL-",
            "SPECIAL-USE",
            "LIST-EXTENDED",
            "LIST-STATUS",
            "ESEARCH",
            "UNSELECT",
            "CHILDREN",
            "STATUS=SIZE",
            "MULTIAPPEND",
        ] {
            caps.push(name.to_owned());
        }
        caps.push(format!("APPENDLIMIT={}", self.ctx.limits.message_bytes));
        caps.join(" ")
    }

    pub fn cmd_capability(&mut self) -> Reply {
        let line = format!("CAPABILITY {}", self.capability_text());
        untagged(&mut self.out, &line);
        Reply::ok("CAPABILITY completed")
    }

    pub fn cmd_enable(&mut self, names: &[String]) -> Reply {
        let mut enabled = Vec::new();
        for name in names {
            match name.as_str() {
                "CONDSTORE" if !self.enabled.condstore => {
                    self.enabled.condstore = true;
                    enabled.push("CONDSTORE");
                }
                "QRESYNC" if !self.enabled.qresync => {
                    self.enabled.qresync = true;
                    self.enabled.condstore = true;
                    enabled.push("QRESYNC");
                }
                "IMAP4REV2" if !self.enabled.rev2 => {
                    self.enabled.rev2 = true;
                    enabled.push("IMAP4rev2");
                }
                _ => {}
            }
        }
        untagged(
            &mut self.out,
            &format!(
                "ENABLED{}",
                enabled.iter().map(|n| format!(" {n}")).collect::<String>()
            ),
        );
        Reply::ok("ENABLE completed")
    }

    pub fn cmd_id(&mut self, params: Option<&[(String, Option<String>)]>) -> Reply {
        if let Some(params) = params {
            let name = params
                .iter()
                .find(|(field, _)| field.eq_ignore_ascii_case("name"))
                .and_then(|(_, value)| value.as_deref())
                .unwrap_or_default();
            let found = quirks::for_client(name);
            tracing::debug!(client = %name.escape_debug(), hide_condstore = found.hide_condstore, "imap client identified");
        }
        let mut line = b"* ID (".to_vec();
        string(&mut line, b"name");
        line.push(b' ');
        string(&mut line, b"a.cloud");
        line.extend_from_slice(b")\r\n");
        self.out.extend_from_slice(&line);
        Reply::ok("ID completed")
    }

    pub fn cmd_namespace(&mut self) -> Reply {
        untagged(&mut self.out, "NAMESPACE ((\"\" \"/\")) NIL NIL");
        Reply::ok("NAMESPACE completed")
    }

    pub async fn cmd_login(&mut self, user: &str, secret: &str) -> Handled {
        if !self.conn.stream.is_tls() {
            return Ok(Reply::no_code(
                "PRIVACYREQUIRED",
                "TLS is required before login",
            ));
        }
        self.sign_in(user, secret).await
    }

    pub async fn cmd_authenticate(&mut self, mechanism: &str, initial: Option<String>) -> Handled {
        if !self.conn.stream.is_tls() {
            return Ok(Reply::no_code(
                "PRIVACYREQUIRED",
                "TLS is required before authentication",
            ));
        }
        if mechanism != "PLAIN" {
            return Ok(Reply::no("unsupported authentication mechanism"));
        }
        let encoded = match initial {
            Some(text) => text,
            None => {
                self.out.extend_from_slice(b"+ \r\n");
                self.conn.send(&mut self.out).await?;
                let line = self.conn.read_line(MAX_AUTH_LINE).await?;
                String::from_utf8_lossy(&line).into_owned()
            }
        };
        if encoded == "*" {
            return Ok(Reply::bad("authentication cancelled"));
        }
        let decoded = if encoded == "=" {
            Some(Vec::new())
        } else {
            base64::engine::general_purpose::STANDARD
                .decode(encoded.as_bytes())
                .ok()
        };
        let Some(decoded) = decoded else {
            return Ok(Reply::bad("invalid base64"));
        };
        let parts: Vec<&[u8]> = decoded.split(|&b| b == 0).collect();
        let [authorization, user, secret] = parts.as_slice() else {
            return Ok(Reply::bad("invalid PLAIN response"));
        };
        let (Ok(authorization), Ok(user), Ok(secret)) = (
            std::str::from_utf8(authorization),
            std::str::from_utf8(user),
            std::str::from_utf8(secret),
        ) else {
            return Ok(Reply::bad("invalid PLAIN response"));
        };
        if !authorization.is_empty() && authorization != user {
            return Ok(Reply::no_code(
                "AUTHORIZATIONFAILED",
                "proxy authorization is not allowed",
            ));
        }
        self.sign_in(user, secret).await
    }

    async fn sign_in(&mut self, user: &str, secret: &str) -> Handled {
        let outcome = crate::auth::Authenticator::new(self.ctx.cloud.clone(), "imap")
            .verify(user, secret, self.peer)
            .await;
        let (found, token_id) = match outcome {
            Ok(found) => found,
            Err(_) => return self.failed_login().await,
        };
        let Some(slot) = self.ctx.claim_user(found.id) else {
            return Ok(Reply::no_code(
                "LIMIT",
                "too many connections for this account",
            ));
        };
        if let Err(error) = self.ctx.cloud.mail.ensure_special_mailboxes(found.id).await {
            tracing::error!(%error, "could not prepare mailboxes");
            return Ok(Reply::no_code("SERVERBUG", "internal error"));
        }
        self.account = Some(Account {
            user: found,
            token_id,
            _slot: slot,
        });
        self.failures = 0;
        let text = format!("CAPABILITY {}", self.capability_text());
        Ok(Reply::ok_code(text, "Authentication successful"))
    }

    async fn failed_login(&mut self) -> Handled {
        self.failures += 1;
        let delay = self.ctx.limits.auth_failure_delay;
        if delay > Duration::ZERO {
            tokio::time::sleep(delay).await;
        }
        let reply = Reply::no_code("AUTHENTICATIONFAILED", "authentication failed");
        if self.failures >= self.ctx.limits.auth_failures {
            return Err(Stop::FailThenBye(reply));
        }
        Ok(reply)
    }
}
