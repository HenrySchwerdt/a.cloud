use smtp_proto::{MAIL_BODY_7BIT, MAIL_BODY_8BITMIME, MailFrom, RcptTo};

use super::Role;
use super::address::{normalize, without_tag};
use super::reply::{self, Reply};
use super::session::{Recipient, Session, Transaction};

const SUPPORTED_MAIL_FLAGS: u64 = MAIL_BODY_7BIT | MAIL_BODY_8BITMIME;

impl Session {
    pub(super) async fn gate(&mut self) -> Option<Reply> {
        if self.role == Role::Submission && !self.conn.is_tls() {
            return Some(Reply::new(
                530,
                "5.7.0",
                "Must issue a STARTTLS command first",
            ));
        }
        if self.helo.is_none() {
            return Some(reply::bad_sequence());
        }
        if self.role == Role::Submission {
            let Some(account) = self.account.clone() else {
                return Some(Reply::new(530, "5.7.0", "Authentication required"));
            };
            if !self.authenticator.is_current(&account).await {
                self.closing = true;
                return Some(Reply::new(
                    421,
                    "4.7.0",
                    "The credentials are no longer valid",
                ));
            }
        }
        None
    }

    async fn owns(&self, user_id: i64, address: &acloud_core::mail::ParsedAddress) -> bool {
        let Ok(owned) = self.server.cloud.mail.addresses_of(user_id).await else {
            return false;
        };
        let bare = without_tag(address);
        owned.iter().filter(|a| !a.is_catch_all).any(|a| {
            a.domain == address.domain
                && (a.local_part == address.local || a.local_part == bare.local)
        })
    }

    pub(super) async fn owns_text(&self, user_id: i64, text: &str) -> bool {
        match normalize(text) {
            Some(parsed) => self.owns(user_id, &parsed).await,
            None => false,
        }
    }

    pub(super) async fn mail(&mut self, from: MailFrom<String>) -> Reply {
        if let Some(refusal) = self.gate().await {
            return refusal;
        }
        if self.tx.is_some() {
            return reply::bad_sequence();
        }
        if self.messages >= self.limits().max_messages {
            self.closing = true;
            return Reply::new(421, "4.7.0", "Too many messages in this session");
        }
        let unsupported = from.flags & !SUPPORTED_MAIL_FLAGS != 0
            || from.env_id.is_some()
            || from.by != 0
            || from.solicit.is_some()
            || from.mtrk.is_some()
            || from.hold_for != 0
            || from.hold_until != 0
            || from.mt_priority != 0;
        if unsupported {
            return Reply::new(555, "5.5.4", "Parameter not supported");
        }
        if from.size > self.limits().max_message_bytes {
            return Reply::new(552, "5.3.4", "Message size exceeds the limit");
        }
        let sender = if from.address.is_empty() {
            String::new()
        } else {
            match normalize(&from.address) {
                Some(parsed) => parsed.canonical(),
                None => return Reply::new(501, "5.1.7", "Invalid sender address"),
            }
        };
        if let Some(refusal) = self.check_sender(&sender).await {
            return refusal;
        }
        self.tx = Some(Transaction {
            from: sender,
            recipients: Vec::new(),
        });
        Reply::new(250, "2.1.0", "Sender OK")
    }

    async fn check_sender(&self, sender: &str) -> Option<Reply> {
        if self.role != Role::Submission {
            return None;
        }
        let account = self.account.as_ref()?;
        if sender.is_empty() || !self.owns_text(account.user_id, sender).await {
            return Some(Reply::new(
                553,
                "5.7.1",
                "Sender address rejected: not owned by you",
            ));
        }
        None
    }

    pub(super) async fn rcpt(&mut self, to: RcptTo<String>) -> Reply {
        if self.role == Role::Submission && !self.conn.is_tls() {
            return Reply::new(530, "5.7.0", "Must issue a STARTTLS command first");
        }
        let Some(tx) = self.tx.as_ref() else {
            return reply::bad_sequence();
        };
        if tx.recipients.len() >= self.limits().max_recipients {
            return Reply::new(452, "4.5.3", "Too many recipients");
        }
        if to.orcpt.is_some() || to.flags != 0 || to.rrvs != 0 {
            return Reply::new(555, "5.5.4", "Parameter not supported");
        }
        let text = if to.address.eq_ignore_ascii_case("postmaster") {
            format!("postmaster@{}", self.server.config.hostname)
        } else {
            to.address
        };
        let Some(parsed) = normalize(&text) else {
            return self
                .rcpt_failed(Reply::new(501, "5.1.3", "Invalid recipient address"))
                .await;
        };
        if let Some(limit) = self.recipient_limit().await {
            return limit;
        }
        match self
            .server
            .cloud
            .mail
            .resolve_recipient(&parsed.canonical())
            .await
        {
            Ok(Some(user_id)) => self.accept(parsed.canonical(), Some(user_id)),
            Ok(None) => self.unresolved(parsed).await,
            Err(_) => reply::temporary(),
        }
    }

    async fn recipient_limit(&self) -> Option<Reply> {
        let account = self.account.as_ref()?;
        let key = format!("rcpt:{}", account.user_id);
        if self.server.recipient_rate.allows(&key).await {
            return None;
        }
        Some(Reply::new(452, "4.5.3", "Recipient limit per hour reached"))
    }

    fn accept(&mut self, address: String, local: Option<i64>) -> Reply {
        if let Some(tx) = self.tx.as_mut() {
            tx.recipients.push(Recipient { address, local });
        }
        Reply::new(250, "2.1.5", "Recipient OK")
    }

    async fn hosts_domain(&self, domain: &str) -> Option<bool> {
        let domains = self.server.cloud.mail.domains().await.ok()?;
        Some(domains.iter().any(|d| d.is_enabled && d.name == domain))
    }

    async fn unresolved(&mut self, parsed: acloud_core::mail::ParsedAddress) -> Reply {
        let Some(is_local) = self.hosts_domain(&parsed.domain).await else {
            return reply::temporary();
        };
        if is_local {
            return self
                .rcpt_failed(Reply::new(550, "5.1.1", "Mailbox unavailable"))
                .await;
        }
        if self.role == Role::Submission {
            return self.accept(parsed.canonical(), None);
        }
        self.rcpt_failed(Reply::new(554, "5.7.1", "Relay access denied"))
            .await
    }

    async fn rcpt_failed(&mut self, answer: Reply) -> Reply {
        self.rcpt_failures += 1;
        let limits = self.limits().clone();
        self.server
            .guard
            .abuse(self.peer.ip(), limits.abuse_per_day, limits.ban);
        self.pause(limits.rcpt_failure_delay).await;
        if self.rcpt_failures >= limits.max_failed_rcpt {
            self.closing = true;
            return Reply::new(421, "4.7.0", "Too many failed recipients");
        }
        answer
    }
}
