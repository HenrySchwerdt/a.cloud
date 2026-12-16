use std::collections::HashMap;
use std::sync::Arc;

use acloud_core::mail::{FlagOp, Flags, MailboxMessage};
use bytes::Bytes;

use super::command::{FetchItem, SeqSet};
use super::connection::{Connection, Handled, Stop};
use super::fetch_render::{Row, needs_raw, render};
use super::response::Reply;
use super::sync::flag_names;
use super::view::{ResolveError, uid_set_text};

const BATCH: usize = 32;
const FLUSH_AT: usize = 128 * 1024;

fn marks_seen(items: &[FetchItem]) -> bool {
    items.iter().any(|item| {
        matches!(
            item,
            FetchItem::Section { peek: false, .. } | FetchItem::Binary { peek: false, .. }
        )
    })
}

impl Connection {
    pub async fn cmd_fetch(
        &mut self,
        uid: bool,
        set: &SeqSet,
        items: Vec<FetchItem>,
        changed_since: Option<u64>,
        vanished: bool,
    ) -> Handled {
        if changed_since.is_some() || items.contains(&FetchItem::ModSeq) {
            self.enabled.condstore = true;
        }
        let Some(selected) = self.selected.as_ref() else {
            return Ok(Reply::bad("no mailbox selected"));
        };
        let cap = self.ctx.limits.messages_per_command;
        let resolved = if uid {
            selected.resolve_uid(set, cap)
        } else {
            selected.resolve_seq(set, cap)
        };
        let targets = match resolved {
            Ok(targets) => targets,
            Err(ResolveError::TooMany) => {
                return Ok(Reply::no_code("LIMIT", "too many messages in one command"));
            }
        };
        let (user, mailbox_id, read_only) = (self.uid(), selected.mailbox.id, selected.read_only);
        if vanished && self.enabled.qresync {
            self.vanished_since(set, changed_since.unwrap_or(0)).await;
        }
        let implicit_seen = marks_seen(&items) && !read_only;
        let wants_raw = needs_raw(&items);
        let items = Arc::new(items);
        let since = changed_since.map(|value| i64::try_from(value).unwrap_or(i64::MAX));
        for batch in targets.chunks(BATCH) {
            let seqs: HashMap<i64, usize> = batch.iter().map(|&(seq, uid)| (uid, seq)).collect();
            let uids: Vec<i64> = batch.iter().map(|&(_, uid)| uid).collect();
            let Ok(rows) = self.ctx.cloud.mail.fetch(user, mailbox_id, &uids).await else {
                continue;
            };
            for message in rows {
                if since.is_some_and(|since| message.modseq <= since) {
                    continue;
                }
                let Some(&seq) = seqs.get(&message.uid) else {
                    continue;
                };
                self.fetch_one(message, seq, &items, implicit_seen, wants_raw)
                    .await?;
                if self.out.len() > FLUSH_AT {
                    self.conn.send(&mut self.out).await?;
                }
            }
        }
        Ok(Reply::ok("FETCH completed"))
    }

    async fn fetch_one(
        &mut self,
        mut message: MailboxMessage,
        seq: usize,
        items: &Arc<Vec<FetchItem>>,
        implicit_seen: bool,
        wants_raw: bool,
    ) -> Result<(), Stop> {
        let (user, mailbox_id) = (
            self.uid(),
            self.selected.as_ref().map_or(0, |s| s.mailbox.id),
        );
        let mut force_flags = false;
        if implicit_seen && !message.is_seen {
            let seen = FlagOp::Add(Flags::seen());
            if let Ok(outcome) = self
                .ctx
                .cloud
                .mail
                .store_flags(user, mailbox_id, &[message.uid], &seen, None)
                .await
            {
                message.is_seen = true;
                if let Some(update) = outcome.updated.first() {
                    message.modseq = update.modseq;
                }
                force_flags = true;
            }
        }
        let raw: Option<Bytes> = if wants_raw {
            match self.ctx.cloud.mail.raw(&message.blob).await {
                Ok(raw) => Some(raw),
                Err(error) => {
                    tracing::warn!(%error, uid = message.uid, "message body is missing");
                    Some(Bytes::new())
                }
            }
        } else {
            None
        };
        let row = Row {
            seq,
            uid: message.uid,
            flags: flag_names(&message),
            internal_date: message.internal_date,
            size: message.size,
            modseq: message.modseq,
        };
        let items = Arc::clone(items);
        let rendered = tokio::task::spawn_blocking(move || {
            let mut out = Vec::new();
            render(raw.as_deref(), &items, &row, force_flags, &mut out);
            out
        })
        .await
        .map_err(|_| Stop::Closed)?;
        self.out.extend_from_slice(&rendered);
        Ok(())
    }

    async fn vanished_since(&mut self, set: &SeqSet, since: u64) {
        let Some(selected) = self.selected.as_ref() else {
            return;
        };
        let since = i64::try_from(since).unwrap_or(i64::MAX);
        let Ok(changes) = self
            .ctx
            .cloud
            .mail
            .changes_since(self.uid(), selected.mailbox.id, since)
            .await
        else {
            return;
        };
        let ranges = set.resolve(u64::try_from(selected.mailbox.uidnext - 1).unwrap_or(0));
        let gone: Vec<i64> = changes
            .expunged
            .iter()
            .map(|entry| entry.uid)
            .filter(|&uid| {
                u64::try_from(uid)
                    .is_ok_and(|u| ranges.iter().any(|&(low, high)| (low..=high).contains(&u)))
            })
            .collect();
        if !gone.is_empty() {
            self.out.extend_from_slice(
                format!("* VANISHED (EARLIER) {}\r\n", uid_set_text(&gone)).as_bytes(),
            );
        }
    }
}
