use super::command::Command;
use super::connection::{Connection, Handled, Stop};
use super::response::Reply;

impl Connection {
    pub(super) async fn dispatch(&mut self, tag: &str, command: Command) -> Handled {
        match command {
            Command::Capability => Ok(self.cmd_capability()),
            Command::Noop | Command::Check => self.cmd_noop().await,
            Command::Logout => Err(Stop::Logout(Reply::ok("LOGOUT completed"))),
            Command::StartTls => Ok(Reply::bad("STARTTLS is not available")),
            Command::Login { user, secret } => self.cmd_login(&user, &secret).await,
            Command::Authenticate { mechanism, initial } => {
                self.cmd_authenticate(&mechanism, initial).await
            }
            Command::Enable(names) => Ok(self.cmd_enable(&names)),
            Command::Id(params) => Ok(self.cmd_id(params.as_deref())),
            Command::Namespace => Ok(self.cmd_namespace()),
            Command::Idle => self.cmd_idle().await,
            other => self.dispatch_mailbox(tag, other).await,
        }
    }

    async fn dispatch_mailbox(&mut self, tag: &str, command: Command) -> Handled {
        match command {
            Command::Select {
                mailbox,
                params,
                read_only,
            } => self.cmd_select(&mailbox, params, read_only).await,
            Command::Create(name) => self.cmd_create(&name).await,
            Command::Delete(name) => self.cmd_delete(&name).await,
            Command::Rename(from, to) => self.cmd_rename(&from, &to).await,
            Command::Subscribe(name) => self.cmd_subscribe(&name, true).await,
            Command::Unsubscribe(name) => self.cmd_subscribe(&name, false).await,
            Command::List(args) => self.cmd_list(&args).await,
            Command::Lsub { reference, pattern } => self.cmd_lsub(&reference, &pattern).await,
            Command::Status { mailbox, items } => self.cmd_status(&mailbox, &items).await,
            Command::Append {
                mailbox,
                flags,
                date,
                message,
            } => self.cmd_append(&mailbox, &flags, date, message).await,
            other => self.dispatch_selected(tag, other).await,
        }
    }

    async fn dispatch_selected(&mut self, tag: &str, command: Command) -> Handled {
        match command {
            Command::Close => self.cmd_close().await,
            Command::Unselect => Ok(self.cmd_unselect()),
            Command::Expunge { uids } => self.cmd_expunge(uids).await,
            Command::Search {
                uid,
                charset: _,
                returns,
                key,
            } => self.cmd_search(uid, returns, &key, tag).await,
            Command::Fetch {
                uid,
                set,
                items,
                changed_since,
                vanished,
            } => {
                self.cmd_fetch(uid, &set, items, changed_since, vanished)
                    .await
            }
            Command::Store {
                uid,
                set,
                mode,
                silent,
                flags,
                unchanged_since,
            } => {
                self.cmd_store(uid, &set, mode, silent, &flags, unchanged_since)
                    .await
            }
            Command::Copy { uid, set, mailbox } => {
                self.cmd_transfer(uid, &set, &mailbox, false).await
            }
            Command::Move { uid, set, mailbox } => {
                self.cmd_transfer(uid, &set, &mailbox, true).await
            }
            _ => Ok(Reply::bad("unknown command")),
        }
    }
}
