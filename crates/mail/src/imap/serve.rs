use std::future::Future;
use std::net::SocketAddr;
use std::time::Duration;

use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;
use tokio::task::JoinSet;
use tokio_rustls::TlsAcceptor;

use super::conn::Conn;
use super::connection::Connection;
use super::context::{ImapContext, TlsMode};
use super::stream::Stream;

const HANDSHAKE_TIMEOUT: Duration = Duration::from_secs(10);
const DRAIN_TIMEOUT: Duration = Duration::from_secs(5);

pub async fn serve(listener: TcpListener, ctx: ImapContext, shutdown: impl Future) {
    ctx.start_hub();
    let (stop_tx, stop_rx) = watch::channel(false);
    let acceptor = TlsAcceptor::from(std::sync::Arc::clone(&ctx.tls));
    let mut sessions = JoinSet::new();
    tokio::pin!(shutdown);
    loop {
        tokio::select! {
            _ = &mut shutdown => break,
            accepted = listener.accept() => match accepted {
                Ok((tcp, peer)) => {
                    sessions.spawn(handle(tcp, peer, ctx.clone(), acceptor.clone(), stop_rx.clone()));
                }
                Err(error) => {
                    tracing::warn!(%error, "accept failed");
                    tokio::time::sleep(Duration::from_millis(100)).await;
                }
            },
            Some(_) = sessions.join_next(), if !sessions.is_empty() => {}
        }
    }
    let _ = stop_tx.send(true);
    let _ = tokio::time::timeout(DRAIN_TIMEOUT, async {
        while sessions.join_next().await.is_some() {}
    })
    .await;
}

async fn handle(
    tcp: TcpStream,
    peer: SocketAddr,
    ctx: ImapContext,
    acceptor: TlsAcceptor,
    stop: watch::Receiver<bool>,
) {
    let Some(slot) = ctx.claim_ip(peer.ip()) else {
        let mut tcp = tcp;
        let _ =
            tokio::io::AsyncWriteExt::write_all(&mut tcp, b"* BYE Too many connections\r\n").await;
        return;
    };
    let _ = tcp.set_nodelay(true);
    let stream = match ctx.mode {
        TlsMode::Implicit => {
            match tokio::time::timeout(HANDSHAKE_TIMEOUT, acceptor.accept(tcp)).await {
                Ok(Ok(tls)) => Stream::Tls(Box::new(tls)),
                _ => return,
            }
        }
        TlsMode::StartTls => Stream::Plain(tcp),
    };
    let conn = Conn::new(
        stream,
        std::sync::Arc::clone(&ctx.limits),
        std::sync::Arc::clone(&ctx.literal_pool),
    );
    let connection = Connection::new(ctx, conn, peer.ip(), slot, stop);
    connection.run(Some(acceptor)).await;
}
