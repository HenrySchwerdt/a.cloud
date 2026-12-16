use tokio::sync::broadcast::error::RecvError;

use super::connection::{Connection, Handled, Stop};
use super::response::Reply;

impl Connection {
    pub async fn cmd_idle(&mut self) -> Handled {
        self.sync(true).await?;
        self.out.extend_from_slice(b"+ idling\r\n");
        self.conn.send(&mut self.out).await?;
        let deadline = tokio::time::sleep(self.ctx.limits.idle_timeout);
        tokio::pin!(deadline);
        loop {
            if let Some(line) = self.conn.take_line(1024)? {
                if line.eq_ignore_ascii_case(b"DONE") {
                    break;
                }
                self.sync(true).await?;
                return Ok(Reply::bad("expected DONE"));
            }
            tokio::select! {
                read = self.conn.fill() => read?,
                change = self.changes.recv() => {
                    let mine = self.user_id();
                    match change {
                        Ok(change) if Some(change.user_id) == mine || change.user_id == 0 => {}
                        Ok(_) => continue,
                        Err(RecvError::Lagged(_)) => {}
                        Err(RecvError::Closed) => return Err(Stop::Closed),
                    }
                    self.sync(true).await?;
                    self.conn.send(&mut self.out).await?;
                }
                _ = self.ticker.tick() => self.check_revocation().await?,
                () = &mut deadline => return Err(Stop::Bye("IDLE timeout".to_owned())),
                _ = self.stop.changed() => return Err(Stop::Bye("server shutting down".to_owned())),
            }
        }
        self.sync(true).await?;
        Ok(Reply::ok("IDLE terminated"))
    }
}
