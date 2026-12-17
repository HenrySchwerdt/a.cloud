mod address;
mod config;
mod data;
mod envelope;
pub mod fuzz;
mod guard;
pub(crate) mod headers;
mod inbound;
mod limits;
mod process;
mod reply;
mod sasl;
mod scanner;
mod session;
mod stream;
mod submission;

use std::io;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use acloud_core::Cloud;
use tokio::net::TcpListener;
use tokio::task::JoinSet;
use tokio::time::timeout;

pub use config::{Config, KeyOpener, Role, Shutdown, shutdown_channel};
pub use limits::Limits;

use crate::rate::Rate;
use guard::Guard;
use session::Session;
use stream::{Conn, Stream};

const SHUTDOWN_GRACE: Duration = Duration::from_secs(10);

#[derive(Clone)]
pub struct Server {
    pub(crate) cloud: Cloud,
    pub(crate) config: Arc<Config>,
    pub(crate) guard: Guard,
    pub(crate) shutdown: Shutdown,
    pub(crate) message_rate: Rate,
    pub(crate) recipient_rate: Rate,
}

impl Server {
    pub fn new(cloud: Cloud, config: Arc<Config>, shutdown: Shutdown) -> Self {
        Self {
            message_rate: Rate::new(cloud.clone(), config.messages_per_hour),
            recipient_rate: Rate::new(cloud.clone(), config.recipients_per_hour),
            cloud,
            config,
            guard: Guard::default(),
            shutdown,
        }
    }

    pub async fn serve(
        &self,
        listener: TcpListener,
        role: Role,
        implicit_tls: bool,
    ) -> io::Result<()> {
        let mut shutdown = self.shutdown.clone();
        let mut sessions = JoinSet::new();
        loop {
            tokio::select! {
                () = shutdown.wait() => break,
                accepted = listener.accept() => {
                    let (socket, peer) = match accepted {
                        Ok(pair) => pair,
                        Err(error) => {
                            tracing::warn!(%error, "accept failed");
                            tokio::time::sleep(Duration::from_millis(100)).await;
                            continue;
                        }
                    };
                    let server = self.clone();
                    sessions.spawn(async move {
                        server.connection(socket, peer, role, implicit_tls).await;
                    });
                }
                Some(_) = sessions.join_next(), if !sessions.is_empty() => {}
            }
        }
        let drained = timeout(SHUTDOWN_GRACE, async {
            while sessions.join_next().await.is_some() {}
        })
        .await;
        if drained.is_err() {
            sessions.abort_all();
        }
        Ok(())
    }

    async fn connection(
        &self,
        socket: tokio::net::TcpStream,
        peer: SocketAddr,
        role: Role,
        implicit_tls: bool,
    ) {
        let limits = self.config.limits(role).clone();
        let Some(_admission) =
            self.guard
                .admit(peer.ip(), limits.max_connections, limits.max_per_ip)
        else {
            return;
        };
        let stream = if implicit_tls {
            let Some(acceptor) = self.config.tls.clone() else {
                return;
            };
            match timeout(limits.tls_timeout, acceptor.accept(socket)).await {
                Ok(Ok(tls)) => Stream::Tls(Box::new(tls)),
                _ => return,
            }
        } else {
            Stream::Plain(socket)
        };
        let conn = Conn::new(stream, limits.write_timeout);
        Session::new(self.clone(), role, peer, conn).run().await;
    }
}
