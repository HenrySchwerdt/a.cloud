use std::collections::BTreeSet;

use acloud_core::identity::{NewAuditEvent, Outcome};
use acloud_core::mail::{DeliveryOptions, NewQueued, RecipientOutcome, Role as MailboxRole};
use bytes::Bytes;
use mail_auth::AuthenticatedMessage;

use super::headers::{count, first_value, has_bare_newline, prepend, strip};
use super::reply::{self, Reply};
use super::session::{Session, Transaction};
use crate::outbound::dkim::{self, Signing};
use crate::outbound::dsn::{self, Failure};

fn client_header(name: &str) -> bool {
    matches!(
        name,
        "return-path"
            | "delivered-to"
            | "x-original-to"
            | "authentication-results"
            | "received-spf"
            | "received"
            | "bcc"
    ) || name.starts_with("x-spam")
        || name.starts_with("x-acloud")
}

fn denied() -> Reply {
    Reply::new(553, "5.7.1", "From header not owned by the sender")
}

fn header_addresses(raw: &[u8]) -> Option<BTreeSet<String>> {
    let parsed = mail_parser::MessageParser::default().parse_headers(raw)?;
    let mut found = BTreeSet::new();
    for address in [parsed.from(), parsed.sender()].into_iter().flatten() {
        if address.has_groups() {
            return None;
        }
        for mailbox in address.mailboxes() {
            found.insert(mailbox.address()?.to_ascii_lowercase());
        }
    }
    Some(found)
}

impl Session {
    pub(super) async fn submission(&mut self, tx: Transaction, raw: Vec<u8>) -> Reply {
        let Some(account) = self.account.clone() else {
            return Reply::new(530, "5.7.0", "Authentication required");
        };
        if !self.authenticator.is_current(&account).await {
            self.closing = true;
            return Reply::new(421, "4.7.0", "The credentials are no longer valid");
        }
        if self
            .server
            .message_rate
            .check(&format!("msg:{}", account.user_id))
            .is_err()
        {
            return Reply::new(452, "4.5.3", "Message limit per hour reached");
        }
        let cleaned = strip(&raw, client_header);
        if let Some(refusal) = self.check_identity(account.user_id, &cleaned).await {
            return refusal;
        }
        let message = self.complete(cleaned);
        self.send(account.user_id, &tx, message).await
    }

    async fn check_identity(&self, user_id: i64, raw: &[u8]) -> Option<Reply> {
        if count(raw, "from") != 1 || count(raw, "sender") > 1 {
            return Some(denied());
        }
        let Some(addresses) = header_addresses(raw) else {
            return Some(denied());
        };
        let authenticated: BTreeSet<String> = AuthenticatedMessage::parse(raw)
            .map(|message| message.from_addresses().iter().cloned().collect())
            .unwrap_or_default();
        let from_only: BTreeSet<String> = addresses
            .iter()
            .filter(|a| authenticated.contains(*a))
            .cloned()
            .collect();
        if from_only.is_empty() || !authenticated.iter().all(|a| addresses.contains(a)) {
            return Some(denied());
        }
        for address in &addresses {
            if !self.owns_text(user_id, address).await {
                return Some(denied());
            }
        }
        None
    }

    fn complete(&self, cleaned: Vec<u8>) -> Vec<u8> {
        let mut lines = Vec::new();
        if count(&cleaned, "date") == 0 {
            let date = mail_builder::headers::date::Date::now().to_rfc822();
            lines.push(format!("Date: {date}\r\n"));
        }
        if count(&cleaned, "message-id") == 0 {
            let id = acloud_core::secret::random_token(24).to_lowercase();
            lines.push(format!(
                "Message-ID: <{id}@{}>\r\n",
                self.server.config.hostname
            ));
        }
        prepend(&cleaned, &lines)
    }

    async fn send(&mut self, user_id: i64, tx: &Transaction, message: Vec<u8>) -> Reply {
        if has_bare_newline(&message) {
            return Reply::new(
                554,
                "5.6.0",
                "Bare line feed or carriage return in the message",
            );
        }
        let locals: Vec<i64> = tx.recipients.iter().filter_map(|r| r.local).collect();
        let remotes: Vec<String> = tx
            .recipients
            .iter()
            .filter(|r| r.local.is_none())
            .map(|r| r.address.clone())
            .collect();
        let key = first_value(&message, "message-id").map(|id| format!("sub:{user_id}:{id}"));
        let mut failures = Vec::new();
        if !locals.is_empty() {
            match self.deliver_to_locals(tx, &locals, &message, key).await {
                Ok(failed) => failures = failed,
                Err(refusal) => return refusal,
            }
        }
        if !remotes.is_empty() {
            let queued = self.enqueue_remote(user_id, tx, remotes, &message).await;
            if let Err(refusal) = queued {
                return refusal;
            }
        }
        self.count_sent(user_id, tx.recipients.len());
        self.notify_failures(user_id, tx, failures, &message).await;
        Reply::new(250, "2.0.0", "Message accepted for delivery")
    }

    fn count_sent(&self, user_id: i64, recipients: usize) {
        self.server
            .message_rate
            .record_failure(&format!("msg:{user_id}"));
        for _ in 0..recipients {
            self.server
                .recipient_rate
                .record_failure(&format!("rcpt:{user_id}"));
        }
    }

    async fn deliver_to_locals(
        &self,
        tx: &Transaction,
        users: &[i64],
        message: &[u8],
        key: Option<String>,
    ) -> Result<Vec<Failure>, Reply> {
        let lines = [
            format!("Return-Path: <{}>\r\n", tx.from),
            self.received_line(true, true),
        ];
        let stored = prepend(message, &lines);
        let options = DeliveryOptions {
            key,
            role: Some(MailboxRole::Inbox),
            ..DeliveryOptions::default()
        };
        let mut unique = users.to_vec();
        unique.sort_unstable();
        unique.dedup();
        let report = self
            .server
            .cloud
            .mail
            .deliver_with(&unique, Bytes::from(stored), &options)
            .await
            .map_err(|_| reply::temporary())?;
        let mut failures = Vec::new();
        for (user, outcome) in &report.recipients {
            let reason = match outcome {
                RecipientOutcome::Temporary => return Err(reply::temporary()),
                RecipientOutcome::QuotaExceeded => "the mailbox is full",
                RecipientOutcome::Rejected => "the mailbox is not available",
                _ => continue,
            };
            for recipient in tx.recipients.iter().filter(|r| r.local == Some(*user)) {
                failures.push(Failure {
                    recipient: recipient.address.clone(),
                    reason: reason.to_owned(),
                });
            }
        }
        Ok(failures)
    }

    async fn enqueue_remote(
        &self,
        user_id: i64,
        tx: &Transaction,
        remotes: Vec<String>,
        message: &[u8],
    ) -> Result<(), Reply> {
        let signed = self.signed(user_id, message).await;
        let queued = NewQueued {
            user_id: Some(user_id),
            envelope_from: tx.from.clone(),
            recipients: remotes,
            raw: Bytes::from(signed),
            dsn_needed: true,
        };
        self.server
            .cloud
            .mail
            .enqueue(queued)
            .await
            .map(|_| ())
            .map_err(|_| reply::temporary())
    }

    async fn signed(&self, user_id: i64, message: &[u8]) -> Vec<u8> {
        let domain = AuthenticatedMessage::parse(message).and_then(|m| {
            m.first_from_address()
                .rsplit_once('@')
                .map(|(_, d)| d.to_owned())
        });
        let Some(domain) = domain else {
            return message.to_vec();
        };
        let config = &self.server.config;
        match dkim::sign(&self.server.cloud, &config.keys, &domain, message).await {
            Signing::Signed(signed) => signed,
            Signing::NoKey => message.to_vec(),
            Signing::Failed(reason) => {
                self.audit_unsigned(user_id, &domain, &reason).await;
                message.to_vec()
            }
        }
    }

    async fn audit_unsigned(&self, user_id: i64, domain: &str, reason: &str) {
        let mut details = std::collections::BTreeMap::new();
        details.insert("reason".to_owned(), reason.to_owned());
        let event = NewAuditEvent {
            actor_id: Some(user_id),
            actor_name: String::new(),
            action: "mail.dkim.unsigned".to_owned(),
            outcome: Outcome::Fail,
            object_type: "mail_domain".to_owned(),
            object_id: String::new(),
            object_label: domain.to_owned(),
            ip: self.peer.ip().to_string(),
            user_agent: String::new(),
            details,
        };
        if let Err(error) = self.server.cloud.identity.audit.record(event).await {
            tracing::warn!(%error, "the audit row for unsigned mail could not be written");
        }
    }

    async fn notify_failures(
        &self,
        user_id: i64,
        tx: &Transaction,
        failures: Vec<Failure>,
        message: &[u8],
    ) {
        let hostname = &self.server.config.hostname;
        let Some(report) = dsn::build(hostname, &tx.from, &failures, message) else {
            return;
        };
        let options = DeliveryOptions::default();
        if let Err(error) = self
            .server
            .cloud
            .mail
            .deliver_with(&[user_id], Bytes::from(report), &options)
            .await
        {
            tracing::warn!(%error, "a local delivery notice could not be stored");
        }
    }
}
