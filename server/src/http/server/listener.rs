use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use tokio::sync::{OwnedSemaphorePermit, Semaphore};

#[derive(Clone, Copy, Debug)]
pub struct ServeOptions {
    pub max_connections: usize,
    pub header_timeout: Duration,
    pub shutdown_grace: Duration,
    pub idle_timeout: Duration,
}

pub type Accepted = (OwnedSemaphorePermit, tokio::net::TcpStream, SocketAddr);

pub async fn next_connection(
    listener: &tokio::net::TcpListener,
    permits: &Arc<Semaphore>,
    mut shutdown: std::pin::Pin<&mut impl Future<Output = ()>>,
) -> std::io::Result<Option<Accepted>> {
    let permit = tokio::select! {
        permit = Arc::clone(permits).acquire_owned() => permit.map_err(std::io::Error::other)?,
        () = shutdown.as_mut() => return Ok(None),
    };
    let accepted = tokio::select! {
        accepted = listener.accept() => accepted?,
        () = shutdown.as_mut() => return Ok(None),
    };

    Ok(Some((permit, accepted.0, accepted.1)))
}
