use acloud_core::mail::{DeliveryOptions, RecipientOutcome, Role as MailboxRole};
use bytes::Bytes;
use mail_auth::dkim::DkimOutput;
use mail_auth::dmarc::Policy;
use mail_auth::dmarc::verify::DmarcParameters;
use mail_auth::headers::HeaderWriter;
use mail_auth::spf::verify::SpfParameters;
use mail_auth::{
    AuthenticatedMessage, AuthenticationResults, DmarcResult, Parameters, ReceivedSpf, SpfResult,
};

use super::headers::{prepend, strip};
use super::reply::Reply;
use super::session::{Session, Transaction};

pub(super) struct Verdict {
    pub headers: Vec<String>,
    pub quarantine: bool,
}

fn internal_header(name: &str) -> bool {
    matches!(
        name,
        "return-path"
            | "delivered-to"
            | "x-original-to"
            | "authentication-results"
            | "received-spf"
    ) || name.starts_with("x-spam")
        || name.starts_with("x-acloud")
}

fn partial_signature(output: &DkimOutput<'_>, body_len: usize) -> bool {
    output
        .signature()
        .is_some_and(|signature| signature.l != 0 && signature.l < body_len as u64)
}

impl Session {
    pub(super) async fn inbound(&mut self, tx: Transaction, raw: Vec<u8>) -> Reply {
        let cleaned = strip(&raw, internal_header);
        let verdict = match self.authenticate_message(&tx.from, &cleaned).await {
            Ok(verdict) => verdict,
            Err(refusal) => return refusal,
        };
        let mut lines = vec![format!("Return-Path: <{}>\r\n", tx.from)];
        lines.extend(verdict.headers);
        lines.push(self.received_line(self.conn.is_tls(), false));
        let stored = prepend(&cleaned, &lines);
        let role = if verdict.quarantine {
            MailboxRole::Junk
        } else {
            MailboxRole::Inbox
        };
        self.deliver_local(&tx, stored, role).await
    }

    async fn authenticate_message(
        &self,
        sender: &str,
        raw: &[u8],
    ) -> Result<Verdict, Reply> {
        let dns = &self.server.config.dns;
        let records = &*dns.records;
        let auth = &dns.authenticator;
        let invalid = || Reply::new(550, "5.7.1", "The From header is missing or not acceptable");
        let message = AuthenticatedMessage::parse(raw).ok_or_else(invalid)?;
        let helo = self.helo.clone().unwrap_or_default();
        let hostname = self.server.config.hostname.as_str();
        let ip = self.peer.ip();
        let spf_parameters = SpfParameters::helo_and_mail_from(ip, &helo, hostname, sender);
        let spf = auth
            .verify_spf(Parameters::new(spf_parameters.clone()).with_cache(records))
            .await;
        let mut dkim = auth
            .verify_dkim(Parameters::new(&message).with_cache(records))
            .await;
        let body_len = message.raw_body().len();
        dkim.retain(|output| !partial_signature(output, body_len));
        let arc = auth
            .verify_arc(Parameters::new(&message).with_cache(records))
            .await;
        let spf_domain = sender
            .rsplit_once('@')
            .map_or(helo.as_str(), |(_, domain)| domain);
        let dmarc = auth
            .verify_dmarc(
                Parameters::new(DmarcParameters::new(&message, &dkim, spf_domain, &spf))
                    .with_cache(records),
            )
            .await;
        if dmarc.domain().is_empty() {
            return Err(invalid());
        }
        let failed = matches!(dmarc.dkim_result(), DmarcResult::Fail(_) | DmarcResult::TempError(_))
            && matches!(dmarc.spf_result(), DmarcResult::Fail(_) | DmarcResult::TempError(_))
            && !matches!(spf.result(), SpfResult::Pass);
        let is_temporary = matches!(dmarc.dkim_result(), DmarcResult::TempError(_))
            || matches!(dmarc.spf_result(), DmarcResult::TempError(_));
        let mut quarantine = false;
        if failed && dmarc.policy() == Policy::Reject {
            return Err(if is_temporary {
                Reply::new(451, "4.7.0", "DMARC could not be evaluated, try again later")
            } else {
                Reply::new(550, "5.7.1", "Rejected by the DMARC policy of the sender domain")
            });
        }
        if failed && dmarc.policy() == Policy::Quarantine {
            quarantine = true;
        }
        let results = AuthenticationResults::new(hostname)
            .with_dkim_results(&dkim, message.first_from_address())
            .with_spf_result(&spf, &spf_parameters)
            .with_arc_result(&arc, ip)
            .with_dmarc_result(&dmarc)
            .to_header();
        let received_spf = ReceivedSpf::new(&spf, &spf_parameters).to_header();
        Ok(Verdict {
            headers: vec![results, received_spf],
            quarantine,
        })
    }

    pub(super) async fn deliver_local(
        &self,
        tx: &Transaction,
        stored: Vec<u8>,
        role: MailboxRole,
    ) -> Reply {
        let mut users: Vec<i64> = tx.recipients.iter().filter_map(|r| r.local).collect();
        users.sort_unstable();
        users.dedup();
        let options = DeliveryOptions {
            role: Some(role),
            ..DeliveryOptions::default()
        };
        let report = match self
            .server
            .cloud
            .mail
            .deliver_with(&users, Bytes::from(stored), &options)
            .await
        {
            Ok(report) => report,
            Err(error) => {
                tracing::warn!(%error, "delivery failed");
                return super::reply::temporary();
            }
        };
        let stored_any = report.recipients.iter().any(|(_, outcome)| {
            matches!(outcome, RecipientOutcome::Delivered(_) | RecipientOutcome::Duplicate)
        });
        if stored_any {
            return Reply::new(250, "2.0.0", "Message accepted");
        }
        let full = report
            .recipients
            .iter()
            .any(|(_, outcome)| matches!(outcome, RecipientOutcome::QuotaExceeded));
        if full {
            Reply::new(552, "5.2.2", "Mailbox is full")
        } else if report
            .recipients
            .iter()
            .any(|(_, outcome)| matches!(outcome, RecipientOutcome::Temporary))
        {
            super::reply::temporary()
        } else {
            Reply::new(550, "5.1.1", "Mailbox unavailable")
        }
    }
}
