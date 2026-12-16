use super::Role;
use super::headers::{count, fields, has_bare_newline, split};
use super::limits::{MAX_HEADER_BYTES, MAX_HEADER_FIELDS, MAX_RECEIVED_HEADERS};
use super::reply::Reply;
use super::session::{Session, Transaction};

impl Session {
    pub(super) async fn process(&mut self, tx: Transaction, message: Vec<u8>) -> Reply {
        if has_bare_newline(&message) {
            return Reply::new(
                554,
                "5.6.0",
                "Bare line feed or carriage return in the message",
            );
        }
        let (head, _) = split(&message);
        if head.len() > MAX_HEADER_BYTES || fields(head).len() > MAX_HEADER_FIELDS {
            return Reply::new(554, "5.6.0", "The message header is too large");
        }
        if count(&message, "received") > MAX_RECEIVED_HEADERS {
            return Reply::new(
                554,
                "5.4.6",
                "Too many Received headers, probably a mail loop",
            );
        }
        match self.role {
            Role::Inbound => self.inbound(tx, message).await,
            Role::Submission => self.submission(tx, message).await,
        }
    }

    pub(super) fn received_line(&self, secure: bool, authenticated: bool) -> String {
        let protocol = match (secure, authenticated) {
            (false, _) => "ESMTP",
            (true, false) => "ESMTPS",
            (true, true) => "ESMTPSA",
        };
        let helo: String = self
            .helo
            .as_deref()
            .unwrap_or("unknown")
            .chars()
            .filter(char::is_ascii_graphic)
            .collect();
        let date = mail_builder::headers::date::Date::now().to_rfc822();
        format!(
            "Received: from {helo} ([{}]) by {} with {protocol} id {}; {date}\r\n",
            self.peer.ip(),
            self.server.config.hostname,
            acloud_core::secret::random_token(16),
        )
    }
}
