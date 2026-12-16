use acloud_core::mail::Query;

use super::command::{QResync, SelectParams, SeqSet};
use super::connection::{Connection, Handled};
use super::errors::core_reply;
use super::response::{Reply, number, untagged, untagged_ok_code};
use super::view::Selected;
use super::view::{ResolveError, uid_set_text};

pub const FLAG_LINE: &str = "FLAGS (\\Answered \\Flagged \\Deleted \\Seen \\Draft)";
pub const PERMANENT: &str = "PERMANENTFLAGS (\\Answered \\Flagged \\Deleted \\Seen \\Draft \\*)";

impl Connection {
    pub async fn cmd_select(
        &mut self,
        name: &str,
        params: SelectParams,
        read_only: bool,
    ) -> Handled {
        self.selected = None;
        if params.qresync.is_some() && !self.enabled.qresync {
            return Ok(Reply::bad("ENABLE QRESYNC first"));
        }
        if params.condstore {
            self.enabled.condstore = true;
        }
        let mailbox = match self.find_mailbox(name).await {
            Ok(mailbox) => mailbox,
            Err(reply) => return Ok(reply),
        };
        let uids = match self.ctx.cloud.mail.all_uids(self.uid(), mailbox.id).await {
            Ok(uids) => uids,
            Err(error) => return Ok(core_reply(&error)),
        };
        untagged(&mut self.out, FLAG_LINE);
        untagged(&mut self.out, &format!("{} EXISTS", uids.len()));
        if !self.enabled.rev2 {
            untagged(&mut self.out, "0 RECENT");
            self.unseen_line(&mailbox, &uids).await;
        }
        untagged_ok_code(
            &mut self.out,
            &format!("UIDVALIDITY {}", mailbox.uidvalidity),
            "UIDs valid",
        );
        untagged_ok_code(
            &mut self.out,
            &format!("UIDNEXT {}", mailbox.uidnext),
            "predicted next UID",
        );
        if self.enabled.condstore {
            untagged_ok_code(
                &mut self.out,
                &format!("HIGHESTMODSEQ {}", mailbox.highestmodseq),
                "highest modseq",
            );
        }
        untagged_ok_code(&mut self.out, PERMANENT, "flags permitted");
        let modseq = mailbox.highestmodseq;
        self.selected = Some(Selected {
            mailbox,
            read_only,
            uids,
            modseq,
        });
        if let Some(resync) = params.qresync {
            self.resync(resync).await;
        }
        let code = if read_only { "READ-ONLY" } else { "READ-WRITE" };
        Ok(Reply::ok_code(
            code,
            if read_only {
                "mailbox examined"
            } else {
                "mailbox opened"
            },
        ))
    }

    async fn unseen_line(&mut self, mailbox: &acloud_core::mail::Mailbox, uids: &[i64]) {
        let query = Query {
            seen: Some(false),
            limit: Some(1),
            ..Query::default()
        };
        let first = self
            .ctx
            .cloud
            .mail
            .search_uids(self.uid(), mailbox.id, &query)
            .await;
        if let Ok(found) = first
            && let Some(uid) = found.first()
            && let Ok(index) = uids.binary_search(uid)
        {
            untagged_ok_code(
                &mut self.out,
                &format!("UNSEEN {}", index + 1),
                "first unseen message",
            );
        }
    }

    async fn resync(&mut self, resync: QResync) {
        let Some(selected) = self.selected.as_ref() else {
            return;
        };
        if i64::from(resync.uidvalidity) != selected.mailbox.uidvalidity {
            return;
        }
        let since = i64::try_from(resync.modseq).unwrap_or(i64::MAX);
        let Ok(changes) = self
            .ctx
            .cloud
            .mail
            .changes_since(self.uid(), selected.mailbox.id, since)
            .await
        else {
            return;
        };
        if changes.is_truncated {
            return;
        }
        let known = resync.known_uids.as_ref();
        let in_known = |uid: i64, set: Option<&SeqSet>| {
            set.is_none_or(|set| {
                set.resolve(u64::try_from(selected.mailbox.uidnext).unwrap_or(0))
                    .iter()
                    .any(|&(low, high)| u64::try_from(uid).is_ok_and(|u| (low..=high).contains(&u)))
            })
        };
        let vanished: Vec<i64> = changes
            .expunged
            .iter()
            .map(|entry| entry.uid)
            .filter(|&uid| in_known(uid, known))
            .collect();
        let updates: Vec<(usize, _)> = changes
            .changed
            .iter()
            .filter_map(|message| {
                selected
                    .seq_of(message.uid)
                    .map(|seq| (seq, message.clone()))
            })
            .collect();
        if !vanished.is_empty() {
            untagged(
                &mut self.out,
                &format!("VANISHED (EARLIER) {}", uid_set_text(&vanished)),
            );
        }
        for (seq, message) in updates {
            self.unsolicited_flags(seq, &message);
        }
    }

    pub fn cmd_unselect(&mut self) -> Reply {
        self.selected = None;
        Reply::ok("mailbox closed")
    }

    pub async fn cmd_close(&mut self) -> Handled {
        let writable = self
            .selected
            .as_ref()
            .is_some_and(|selected| !selected.read_only);
        if writable && let Some(selected) = self.selected.as_ref() {
            let (user, id) = (self.uid(), selected.mailbox.id);
            if let Err(error) = self.ctx.cloud.mail.expunge(user, id, None).await {
                return Ok(core_reply(&error));
            }
        }
        self.selected = None;
        Ok(Reply::ok("CLOSE completed"))
    }

    pub async fn cmd_noop(&mut self) -> Handled {
        self.sync(true).await?;
        Ok(Reply::ok("NOOP completed"))
    }

    pub async fn cmd_expunge(&mut self, uids: Option<SeqSet>) -> Handled {
        self.sync(uids.is_some()).await?;
        let Some(selected) = self.selected.as_ref() else {
            return Ok(Reply::bad("no mailbox selected"));
        };
        if selected.read_only {
            return Ok(Reply::no_code("READ-ONLY", "the mailbox is read-only"));
        }
        let only = match &uids {
            Some(set) => match selected.resolve_uid(set, self.ctx.limits.messages_per_command) {
                Ok(found) => Some(found.into_iter().map(|(_, uid)| uid).collect::<Vec<_>>()),
                Err(ResolveError::TooMany) => {
                    return Ok(Reply::no_code("LIMIT", "too many messages"));
                }
            },
            None => None,
        };
        let (user, id) = (self.uid(), selected.mailbox.id);
        let outcome = match self.ctx.cloud.mail.expunge(user, id, only.as_deref()).await {
            Ok(outcome) => outcome,
            Err(error) => return Ok(core_reply(&error)),
        };
        self.report_expunged(&outcome.uids, outcome.modseq);
        if self.enabled.condstore {
            let modseq = outcome
                .modseq
                .max(self.selected.as_ref().map_or(0, |s| s.modseq));
            return Ok(Reply::ok_code(
                format!("HIGHESTMODSEQ {modseq}"),
                "EXPUNGE completed",
            ));
        }
        Ok(Reply::ok("EXPUNGE completed"))
    }

    pub fn report_expunged(&mut self, uids: &[i64], modseq: i64) {
        let Some(selected) = self.selected.as_mut() else {
            return;
        };
        let reports = selected.remove(uids);
        if uids.is_empty() {
            return;
        }
        if self.enabled.qresync {
            untagged(&mut self.out, &format!("VANISHED {}", uid_set_text(uids)));
        } else {
            for seq in reports {
                self.out.extend_from_slice(b"* ");
                number(&mut self.out, seq);
                self.out.extend_from_slice(b" EXPUNGE\r\n");
            }
        }
        self.advance_own_change(modseq);
    }
}
