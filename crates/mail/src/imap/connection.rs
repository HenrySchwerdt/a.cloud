use std::net::IpAddr;
use std::time::Instant;

use acloud_core::mail::MailChange;
use acloud_core::users::User;
use tokio::sync::{broadcast, watch};
use tokio::time::MissedTickBehavior;
use tokio_rustls::TlsAcceptor;

use super::command::Command;
use super::conn::{Conn, Next, RawRequest, ReadError};
use super::context::{ImapContext, IpSlot, UserSlot};
use super::parse::parse_command;
use super::response::Reply;
use super::view::Selected;

#[derive(Clone, Copy, Debug, Default)]
pub struct Enabled {
    pub condstore: bool,
    pub qresync: bool,
    pub rev2: bool,
}

pub struct Account {
    pub user: User,
    pub token_id: i64,
    pub _slot: UserSlot,
}

pub enum Stop {
    Closed,
    Bye(String),
    Logout(Reply),
    FailThenBye(Reply),
}

impl From<std::io::Error> for Stop {
    fn from(_: std::io::Error) -> Self {
        Self::Closed
    }
}

impl From<ReadError> for Stop {
    fn from(error: ReadError) -> Self {
        match error {
            ReadError::Closed => Self::Closed,
            ReadError::Bye(text) => Self::Bye(text.to_owned()),
        }
    }
}

pub type Handled = Result<Reply, Stop>;

pub struct Connection {
    pub ctx: ImapContext,
    pub conn: Conn,
    pub peer: IpAddr,
    pub out: Vec<u8>,
    pub account: Option<Account>,
    pub selected: Option<Selected>,
    pub enabled: Enabled,
    pub failures: u32,
    pub changes: broadcast::Receiver<MailChange>,
    pub stop: watch::Receiver<bool>,
    pub ticker: tokio::time::Interval,
    window: (Instant, u32),
    _slot: IpSlot,
}

enum Need {
    Any,
    Unauthenticated,
    Authenticated,
    Selected,
}

struct SyncPlan {
    before: bool,
    after: Option<bool>,
}

fn sync_plan(command: &Command) -> SyncPlan {
    match command {
        Command::Fetch { uid, .. }
        | Command::Store { uid, .. }
        | Command::Search { uid, .. }
        | Command::Copy { uid, .. }
        | Command::Move { uid, .. } => SyncPlan {
            before: *uid,
            after: Some(*uid),
        },
        Command::Create(_)
        | Command::Delete(_)
        | Command::Rename(..)
        | Command::Subscribe(_)
        | Command::Unsubscribe(_)
        | Command::List(_)
        | Command::Lsub { .. }
        | Command::Status { .. }
        | Command::Append { .. }
        | Command::Namespace => SyncPlan {
            before: false,
            after: Some(true),
        },
        _ => SyncPlan {
            before: false,
            after: None,
        },
    }
}

fn need(command: &Command) -> Need {
    match command {
        Command::Capability | Command::Noop | Command::Logout | Command::Id(_) => Need::Any,
        Command::StartTls | Command::Login { .. } | Command::Authenticate { .. } => {
            Need::Unauthenticated
        }
        Command::Check
        | Command::Close
        | Command::Unselect
        | Command::Expunge { .. }
        | Command::Search { .. }
        | Command::Fetch { .. }
        | Command::Store { .. }
        | Command::Copy { .. }
        | Command::Move { .. } => Need::Selected,
        _ => Need::Authenticated,
    }
}

impl Connection {
    pub fn new(
        ctx: ImapContext,
        conn: Conn,
        peer: IpAddr,
        slot: IpSlot,
        stop: watch::Receiver<bool>,
    ) -> Self {
        let changes = ctx.hub.subscribe();
        let mut ticker = tokio::time::interval(ctx.limits.revocation_interval);
        ticker.set_missed_tick_behavior(MissedTickBehavior::Delay);
        Self {
            ctx,
            conn,
            peer,
            out: Vec::new(),
            account: None,
            selected: None,
            enabled: Enabled::default(),
            failures: 0,
            changes,
            stop,
            ticker,
            window: (Instant::now(), 0),
            _slot: slot,
        }
    }

    pub fn user_id(&self) -> Option<i64> {
        self.account.as_ref().map(|account| account.user.id)
    }

    pub async fn run(mut self, acceptor: Option<TlsAcceptor>) {
        let outcome = self.session(acceptor.as_ref()).await;
        match outcome {
            Err(Stop::Bye(text)) => {
                self.out.extend_from_slice(
                    format!("* BYE {}\r\n", super::response::clean_text(&text)).as_bytes(),
                );
            }
            Err(Stop::FailThenBye(_) | Stop::Logout(_) | Stop::Closed) | Ok(()) => {}
        }
        let _ = self.conn.send(&mut self.out).await;
    }

    async fn session(&mut self, acceptor: Option<&TlsAcceptor>) -> Result<(), Stop> {
        let greeting = format!(
            "OK [CAPABILITY {}] a.cloud IMAP ready",
            self.capability_text()
        );
        self.out
            .extend_from_slice(format!("* {greeting}\r\n").as_bytes());
        self.conn.send(&mut self.out).await?;
        loop {
            match self.next_request().await? {
                Next::Rejected { tag, reply } => {
                    match tag {
                        Some(tag) => reply.write(&mut self.out, &tag),
                        None => reply.write_untagged(&mut self.out),
                    }
                    self.conn.send(&mut self.out).await?;
                }
                Next::Request(raw) => {
                    self.process(raw, acceptor).await?;
                }
            }
        }
    }

    async fn next_request(&mut self) -> Result<Next, Stop> {
        if self.conn.rbuf.is_empty() {
            self.wait_for_input().await?;
        }
        Ok(self.conn.read_request(self.account.is_some()).await?)
    }

    async fn wait_for_input(&mut self) -> Result<(), Stop> {
        let limit = if self.account.is_some() {
            self.ctx.limits.authenticated_timeout
        } else {
            self.ctx.limits.unauthenticated_timeout
        };
        let deadline = tokio::time::sleep(limit);
        tokio::pin!(deadline);
        loop {
            tokio::select! {
                read = self.conn.fill() => return Ok(read?),
                () = &mut deadline => return Err(Stop::Bye("idle timeout".to_owned())),
                _ = self.ticker.tick() => self.check_revocation().await?,
                _ = self.stop.changed() => return Err(Stop::Bye("server shutting down".to_owned())),
            }
        }
    }

    pub async fn check_revocation(&mut self) -> Result<(), Stop> {
        let Some(account) = &self.account else {
            return Ok(());
        };
        let active = self
            .ctx
            .cloud
            .tokens
            .is_app_token_active(account.user.id, account.token_id)
            .await
            .unwrap_or(true);
        if active {
            Ok(())
        } else {
            Err(Stop::Bye("session revoked".to_owned()))
        }
    }

    fn count_request(&mut self) -> Result<(), Stop> {
        if self.window.0.elapsed().as_secs() >= 60 {
            self.window = (Instant::now(), 0);
        }
        self.window.1 += 1;
        if self.window.1 > self.ctx.limits.requests_per_minute {
            return Err(Stop::Bye("too many requests".to_owned()));
        }
        Ok(())
    }

    async fn process(
        &mut self,
        raw: RawRequest,
        acceptor: Option<&TlsAcceptor>,
    ) -> Result<(), Stop> {
        self.count_request()?;
        self.check_revocation().await?;
        let RawRequest {
            tag,
            tokens,
            permits,
        } = raw;
        let command = match parse_command(&tokens, &self.ctx.limits) {
            Ok(command) => command,
            Err(reply) => return self.write_tagged(&tag, &reply).await,
        };
        drop(tokens);
        let _held = permits;
        let reply = match self.state_check(&command) {
            Some(reply) => reply,
            None => {
                if matches!(command, Command::StartTls) {
                    return self.starttls(&tag, acceptor).await;
                }
                let plan = sync_plan(&command);
                if plan.before {
                    self.sync(true).await?;
                }
                let outcome = self.dispatch(&tag, command).await;
                if let (Ok(_), Some(allow_expunge)) = (&outcome, plan.after) {
                    self.sync(allow_expunge).await?;
                }
                match outcome {
                    Ok(reply) => reply,
                    Err(Stop::Logout(reply)) => {
                        self.out.extend_from_slice(b"* BYE logging out\r\n");
                        reply.write(&mut self.out, &tag);
                        self.conn.send(&mut self.out).await?;
                        return Err(Stop::Closed);
                    }
                    Err(Stop::FailThenBye(reply)) => {
                        self.write_tagged(&tag, &reply).await?;
                        return Err(Stop::Bye("too many authentication failures".to_owned()));
                    }
                    Err(other) => return Err(other),
                }
            }
        };
        self.write_tagged(&tag, &reply).await
    }

    fn state_check(&self, command: &Command) -> Option<Reply> {
        let authenticated = self.account.is_some();
        let invalid = |text: &str| Some(Reply::bad(text));
        match need(command) {
            Need::Any => None,
            Need::Unauthenticated if authenticated => invalid("already authenticated"),
            Need::Unauthenticated => None,
            Need::Authenticated if !authenticated => invalid("authenticate first"),
            Need::Authenticated => None,
            Need::Selected if self.selected.is_none() => invalid("no mailbox selected"),
            Need::Selected => None,
        }
    }

    pub async fn write_tagged(&mut self, tag: &str, reply: &Reply) -> Result<(), Stop> {
        reply.write(&mut self.out, tag);
        self.conn.send(&mut self.out).await?;
        Ok(())
    }

    async fn dispatch(&mut self, tag: &str, command: Command) -> Handled {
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

    async fn starttls(&mut self, tag: &str, acceptor: Option<&TlsAcceptor>) -> Result<(), Stop> {
        let allowed =
            self.ctx.mode == super::context::TlsMode::StartTls && !self.conn.stream.is_tls();
        let Some(acceptor) = acceptor.filter(|_| allowed) else {
            return self
                .write_tagged(tag, &Reply::bad("STARTTLS is not available"))
                .await;
        };
        self.write_tagged(tag, &Reply::ok("Begin TLS negotiation now"))
            .await?;
        self.conn.upgrade(acceptor).await?;
        Ok(())
    }
}
