use acloud_core::mail::Transferred;

use super::command::SeqSet;
use super::connection::{Connection, Handled};
use super::errors::core_reply;
use super::response::{Reply, untagged_ok_code};
use super::view::{ResolveError, uid_set_text};

fn copy_uid_code(moved: &Transferred) -> (Vec<(i64, i64)>, Vec<i64>, String) {
    let mut pairs = moved.pairs.clone();
    pairs.sort_unstable();
    let sources: Vec<i64> = pairs.iter().map(|&(source, _)| source).collect();
    let destinations: Vec<i64> = pairs.iter().map(|&(_, destination)| destination).collect();
    let code = format!(
        "COPYUID {} {} {}",
        moved.uidvalidity,
        uid_set_text(&sources),
        uid_set_text(&destinations)
    );
    (pairs, sources, code)
}

impl Connection {
    pub async fn cmd_transfer(
        &mut self,
        uid: bool,
        set: &SeqSet,
        name: &str,
        is_move: bool,
    ) -> Handled {
        let target = match self.find_mailbox(name).await {
            Ok(mailbox) => mailbox,
            Err(reply) if reply.code.as_deref() == Some("NONEXISTENT") => {
                return Ok(Reply::no_code("TRYCREATE", "no such mailbox"));
            }
            Err(reply) => return Ok(reply),
        };
        let Some(selected) = self.selected.as_ref() else {
            return Ok(Reply::bad("no mailbox selected"));
        };
        if is_move && selected.read_only {
            return Ok(Reply::no_code("READ-ONLY", "the mailbox is read-only"));
        }
        let cap = self.ctx.limits.messages_per_copy;
        let resolved = if uid {
            selected.resolve_uid(set, cap)
        } else {
            selected.resolve_seq(set, cap)
        };
        let uids: Vec<i64> = match resolved {
            Ok(found) => found.into_iter().map(|(_, uid)| uid).collect(),
            Err(ResolveError::TooMany) => {
                return Ok(Reply::no_code("LIMIT", "too many messages in one command"));
            }
        };
        let word = if is_move { "MOVE" } else { "COPY" };
        if uids.is_empty() {
            return Ok(Reply::ok(&format!("{word} completed")));
        }
        let (user, from) = (self.uid(), selected.mailbox.id);
        let mail = &self.ctx.cloud.mail;
        let outcome = if is_move {
            mail.move_messages(user, from, &uids, target.id).await
        } else {
            mail.copy_messages(user, from, &uids, target.id).await
        };
        let moved = match outcome {
            Ok(moved) => moved,
            Err(error) => return Ok(core_reply(&error)),
        };
        let (pairs, sources, code) = copy_uid_code(&moved);
        if is_move {
            if !pairs.is_empty() {
                untagged_ok_code(&mut self.out, &code, "moved");
            }
            self.report_expunged(&sources, moved.source_modseq.unwrap_or(0));
            return Ok(Reply::ok("MOVE completed"));
        }
        if pairs.is_empty() {
            return Ok(Reply::ok("COPY completed"));
        }
        Ok(Reply::ok_code(code, "COPY completed"))
    }
}
