use acloud_core::mail::{FlagOp, Flags};

use super::command::{SeqSet, StoreMode};
use super::connection::{Connection, Handled};
use super::errors::core_reply;
use super::response::{Reply, flag_list};
use super::sync::flag_names;
use super::view::{ResolveError, uid_set_text};

pub fn to_flags(list: &[String]) -> Flags {
    let mut flags = Flags::default();
    for flag in list {
        match flag.to_ascii_lowercase().as_str() {
            "\\seen" => flags.seen = true,
            "\\answered" => flags.answered = true,
            "\\flagged" => flags.flagged = true,
            "\\deleted" => flags.deleted = true,
            "\\draft" => flags.draft = true,
            _ => flags.keywords.push(flag.clone()),
        }
    }
    flags
}

fn flag_op(mode: StoreMode, flags: Flags) -> FlagOp {
    match mode {
        StoreMode::Replace => FlagOp::Replace(flags),
        StoreMode::Add => FlagOp::Add(flags),
        StoreMode::Remove => FlagOp::Remove(flags),
    }
}

impl Connection {
    pub async fn cmd_store(
        &mut self,
        uid: bool,
        set: &SeqSet,
        mode: StoreMode,
        silent: bool,
        flags: &[String],
        unchanged_since: Option<u64>,
    ) -> Handled {
        if unchanged_since.is_some() {
            self.enabled.condstore = true;
        }
        let Some(selected) = self.selected.as_ref() else {
            return Ok(Reply::bad("no mailbox selected"));
        };
        if selected.read_only {
            return Ok(Reply::no_code("READ-ONLY", "the mailbox is read-only"));
        }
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
        let (user, mailbox_id) = (self.uid(), selected.mailbox.id);
        let uids: Vec<i64> = targets.iter().map(|&(_, uid)| uid).collect();
        let op = flag_op(mode, to_flags(flags));
        let since = unchanged_since.map(|value| i64::try_from(value).unwrap_or(i64::MAX));
        let outcome = match self
            .ctx
            .cloud
            .mail
            .store_flags(user, mailbox_id, &uids, &op, since)
            .await
        {
            Ok(outcome) => outcome,
            Err(error) => return Ok(core_reply(&error)),
        };
        let updated: Vec<i64> = outcome.updated.iter().map(|entry| entry.uid).collect();
        if (!silent || since.is_some()) && !updated.is_empty() {
            self.report_store(&updated, uid, silent).await;
        }
        self.advance_own_change(outcome.highestmodseq);
        if outcome.modified.is_empty() {
            return Ok(Reply::ok("STORE completed"));
        }
        let shown = self.modified_numbers(&outcome.modified, uid);
        Ok(Reply::ok_code(
            format!("MODIFIED {}", uid_set_text(&shown)),
            "conditional STORE failed",
        ))
    }

    fn modified_numbers(&self, modified: &[i64], uid: bool) -> Vec<i64> {
        if uid {
            return modified.to_vec();
        }
        let selected = self.selected.as_ref();
        modified
            .iter()
            .filter_map(|&u| {
                selected
                    .and_then(|s| s.seq_of(u))
                    .and_then(|seq| i64::try_from(seq).ok())
            })
            .collect()
    }

    async fn report_store(&mut self, updated: &[i64], uid: bool, silent: bool) {
        let Some(selected) = self.selected.as_ref() else {
            return;
        };
        let Ok(rows) = self
            .ctx
            .cloud
            .mail
            .fetch(self.uid(), selected.mailbox.id, updated)
            .await
        else {
            return;
        };
        for message in rows {
            let Some(seq) = self.selected.as_ref().and_then(|s| s.seq_of(message.uid)) else {
                continue;
            };
            let mut line = format!("* {seq} FETCH (").into_bytes();
            let mut parts: Vec<Vec<u8>> = Vec::new();
            if uid || silent {
                parts.push(format!("UID {}", message.uid).into_bytes());
            }
            if !silent {
                let mut flag_part = b"FLAGS ".to_vec();
                flag_list(&mut flag_part, &flag_names(&message));
                parts.push(flag_part);
            }
            if self.enabled.condstore {
                parts.push(format!("MODSEQ ({})", message.modseq).into_bytes());
            }
            line.extend_from_slice(&parts.join(&b' '));
            line.extend_from_slice(b")\r\n");
            self.out.extend_from_slice(&line);
        }
    }
}
