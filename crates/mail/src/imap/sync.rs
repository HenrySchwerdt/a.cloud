use acloud_core::Error;
use acloud_core::mail::{Changes, MailboxMessage};

use super::connection::{Connection, Stop};
use super::response::{number, untagged};
use super::view::{Selected, uid_set_text};

pub fn flag_names(message: &MailboxMessage) -> Vec<String> {
    let mut flags = Vec::new();
    for (set, name) in [
        (message.is_seen, "\\Seen"),
        (message.is_answered, "\\Answered"),
        (message.is_flagged, "\\Flagged"),
        (message.is_deleted, "\\Deleted"),
        (message.is_draft, "\\Draft"),
    ] {
        if set {
            flags.push(name.to_owned());
        }
    }
    flags.extend(message.keywords.iter().cloned());
    flags
}

fn added_uids(changes: &Changes, known_before: &[i64]) -> Vec<i64> {
    let mut added: Vec<i64> = changes
        .changed
        .iter()
        .map(|m| m.uid)
        .filter(|uid| known_before.binary_search(uid).is_err())
        .collect();
    added.sort_unstable();
    added.dedup();
    added
}

fn flag_updates(
    selected: &Selected,
    changes: &Changes,
    known_before: &[i64],
) -> Vec<(usize, MailboxMessage)> {
    changes
        .changed
        .iter()
        .filter(|message| known_before.binary_search(&message.uid).is_ok())
        .filter_map(|message| {
            selected
                .seq_of(message.uid)
                .map(|seq| (seq, message.clone()))
        })
        .collect()
}

impl Connection {
    pub async fn sync(&mut self, allow_expunge: bool) -> Result<(), Stop> {
        let Some(selected) = self.selected.as_ref() else {
            return Ok(());
        };
        let (user, id, since) = (self.uid(), selected.mailbox.id, selected.modseq);
        let mail = &self.ctx.cloud.mail;
        let current = match mail.mailbox(user, id).await {
            Ok(current) => current,
            Err(Error::NotFound) => {
                return Err(Stop::Bye("the selected mailbox was deleted".to_owned()));
            }
            Err(error) => {
                tracing::warn!(%error, "could not check the selected mailbox");
                return Ok(());
            }
        };
        if current.highestmodseq == since {
            return Ok(());
        }
        let Ok(changes) = mail.changes_since(user, id, since).await else {
            return Ok(());
        };
        let Some(selected) = self.selected.as_mut() else {
            return Ok(());
        };
        let gone: Vec<i64> = changes
            .expunged
            .iter()
            .map(|entry| entry.uid)
            .filter(|uid| selected.uids.binary_search(uid).is_ok())
            .collect();
        if !gone.is_empty() && !allow_expunge {
            return Ok(());
        }
        let known_before = selected.uids.clone();
        let reports = selected.remove(&gone);
        let added = added_uids(&changes, &known_before);
        let grew = !added.is_empty();
        selected.uids.extend(added.iter().copied());
        selected.modseq = changes.highestmodseq;
        let total = selected.uids.len();
        let updates = flag_updates(selected, &changes, &known_before);
        self.announce(&gone, &reports, total, grew);
        for (seq, message) in updates {
            self.unsolicited_flags(seq, &message);
        }
        Ok(())
    }

    fn announce(&mut self, gone: &[i64], reports: &[usize], total: usize, grew: bool) {
        if self.enabled.qresync && !gone.is_empty() {
            untagged(&mut self.out, &format!("VANISHED {}", uid_set_text(gone)));
        } else {
            for seq in reports {
                untagged(&mut self.out, &format!("{seq} EXPUNGE"));
            }
        }
        if grew || !gone.is_empty() {
            untagged(&mut self.out, &format!("{total} EXISTS"));
        }
    }

    pub fn unsolicited_flags(&mut self, seq: usize, message: &MailboxMessage) {
        self.out
            .extend_from_slice(format!("* {seq} FETCH (UID {} FLAGS (", message.uid).as_bytes());
        self.out
            .extend_from_slice(flag_names(message).join(" ").as_bytes());
        self.out.push(b')');
        if self.enabled.condstore {
            self.out.extend_from_slice(b" MODSEQ (");
            number(&mut self.out, message.modseq);
            self.out.push(b')');
        }
        self.out.extend_from_slice(b")\r\n");
    }

    pub fn advance_own_change(&mut self, modseq: i64) {
        if let Some(selected) = self.selected.as_mut()
            && modseq == selected.modseq + 1
        {
            selected.modseq = modseq;
        }
    }
}
