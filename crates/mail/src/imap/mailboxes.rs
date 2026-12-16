use acloud_core::Error;
use acloud_core::mail::{Mailbox, MailboxStatus};

use super::command::StatusItem;
use super::connection::{Connection, Handled};
use super::errors::core_reply;
use super::response::{Reply, number, string};
use super::utf7;

pub fn wire_name(name: &str) -> String {
    utf7::encode(name)
}

impl Connection {
    pub fn uid(&self) -> i64 {
        self.user_id().unwrap_or_default()
    }

    pub async fn find_mailbox(&self, name: &str) -> Result<Mailbox, Reply> {
        self.ctx
            .cloud
            .mail
            .mailbox_named(self.uid(), name)
            .await
            .map_err(|error| match error {
                Error::NotFound => Reply::no_code("NONEXISTENT", "no such mailbox"),
                other => core_reply(&other),
            })
    }

    pub async fn cmd_create(&mut self, name: &str) -> Handled {
        let name = name.strip_suffix('/').unwrap_or(name);
        if name.eq_ignore_ascii_case("INBOX") {
            return Ok(Reply::no_code("ALREADYEXISTS", "INBOX already exists"));
        }
        let outcome = self.ctx.cloud.mail.create_mailbox(self.uid(), name).await;
        Ok(match outcome {
            Ok(_) => Reply::ok("CREATE completed"),
            Err(error) => core_reply(&error),
        })
    }

    pub async fn cmd_delete(&mut self, name: &str) -> Handled {
        if name.eq_ignore_ascii_case("INBOX") {
            return Ok(Reply::no_code("CANNOT", "INBOX cannot be deleted"));
        }
        let mailbox = match self.find_mailbox(name).await {
            Ok(mailbox) => mailbox,
            Err(reply) => return Ok(reply),
        };
        let outcome = self
            .ctx
            .cloud
            .mail
            .delete_mailbox(self.uid(), mailbox.id)
            .await;
        Ok(match outcome {
            Ok(()) => Reply::ok("DELETE completed"),
            Err(Error::Invalid { reason, .. }) if reason.contains("child") => {
                Reply::no_code("HASCHILDREN", "mailbox has child mailboxes")
            }
            Err(error) => core_reply(&error),
        })
    }

    pub async fn cmd_rename(&mut self, from: &str, to: &str) -> Handled {
        if from.eq_ignore_ascii_case("INBOX") || to.eq_ignore_ascii_case("INBOX") {
            return Ok(Reply::no_code("CANNOT", "INBOX cannot be renamed"));
        }
        let mailbox = match self.find_mailbox(from).await {
            Ok(mailbox) => mailbox,
            Err(reply) => return Ok(reply),
        };
        let outcome = self
            .ctx
            .cloud
            .mail
            .rename_mailbox(self.uid(), mailbox.id, to)
            .await;
        Ok(match outcome {
            Ok(_) => Reply::ok("RENAME completed"),
            Err(error) => core_reply(&error),
        })
    }

    pub async fn cmd_subscribe(&mut self, name: &str, subscribe: bool) -> Handled {
        let mailbox = match self.find_mailbox(name).await {
            Ok(mailbox) => mailbox,
            Err(reply) => return Ok(reply),
        };
        if subscribe {
            let mailboxes = self.ctx.cloud.mail.mailboxes(self.uid()).await;
            let subscribed =
                mailboxes.map_or(0, |all| all.iter().filter(|m| m.is_subscribed).count());
            if subscribed >= self.ctx.limits.subscriptions {
                return Ok(Reply::no_code("LIMIT", "too many subscriptions"));
            }
        }
        let outcome = self
            .ctx
            .cloud
            .mail
            .set_subscribed(self.uid(), mailbox.id, subscribe)
            .await;
        Ok(match outcome {
            Ok(()) => Reply::ok(if subscribe {
                "SUBSCRIBE completed"
            } else {
                "UNSUBSCRIBE completed"
            }),
            Err(error) => core_reply(&error),
        })
    }

    async fn deleted_count(&self, mailbox: &Mailbox) -> usize {
        let query = acloud_core::mail::Query {
            deleted: Some(true),
            ..Default::default()
        };
        self.ctx
            .cloud
            .mail
            .search_uids(self.uid(), mailbox.id, &query)
            .await
            .map_or(0, |uids| uids.len())
    }

    async fn status_item(
        &mut self,
        line: &mut Vec<u8>,
        item: &StatusItem,
        mailbox: &Mailbox,
        status: &MailboxStatus,
    ) {
        match item {
            StatusItem::Messages => {
                line.extend_from_slice(b"MESSAGES ");
                number(line, status.exists);
            }
            StatusItem::Recent => line.extend_from_slice(b"RECENT 0"),
            StatusItem::UidNext => {
                line.extend_from_slice(b"UIDNEXT ");
                number(line, status.uidnext);
            }
            StatusItem::UidValidity => {
                line.extend_from_slice(b"UIDVALIDITY ");
                number(line, status.uidvalidity);
            }
            StatusItem::Unseen => {
                line.extend_from_slice(b"UNSEEN ");
                number(line, status.unseen);
            }
            StatusItem::Deleted => {
                let deleted = self.deleted_count(mailbox).await;
                line.extend_from_slice(b"DELETED ");
                number(line, deleted);
            }
            StatusItem::Size => {
                line.extend_from_slice(b"SIZE ");
                number(line, status.size);
            }
            StatusItem::HighestModSeq => {
                line.extend_from_slice(b"HIGHESTMODSEQ ");
                number(line, status.highestmodseq);
                self.enabled.condstore = true;
            }
            StatusItem::AppendLimit => {
                line.extend_from_slice(b"APPENDLIMIT ");
                number(line, self.ctx.limits.message_bytes);
            }
        }
    }

    pub async fn status_line(
        &mut self,
        mailbox: &Mailbox,
        items: &[StatusItem],
    ) -> Result<Vec<u8>, Reply> {
        let status = self
            .ctx
            .cloud
            .mail
            .mailbox_status(self.uid(), mailbox.id)
            .await
            .map_err(|error| core_reply(&error))?;
        let mut line = b"* STATUS ".to_vec();
        string(&mut line, wire_name(&mailbox.name).as_bytes());
        line.extend_from_slice(b" (");
        for (position, item) in items.iter().enumerate() {
            if position > 0 {
                line.push(b' ');
            }
            self.status_item(&mut line, item, mailbox, &status).await;
        }
        line.extend_from_slice(b")\r\n");
        Ok(line)
    }

    pub async fn cmd_status(&mut self, name: &str, items: &[StatusItem]) -> Handled {
        let mailbox = match self.find_mailbox(name).await {
            Ok(mailbox) => mailbox,
            Err(reply) => return Ok(reply),
        };
        match self.status_line(&mailbox, items).await {
            Ok(line) => {
                self.out.extend_from_slice(&line);
                Ok(Reply::ok("STATUS completed"))
            }
            Err(reply) => Ok(reply),
        }
    }
}
