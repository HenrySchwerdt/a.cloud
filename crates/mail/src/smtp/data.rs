use super::headers::{TERMINATOR, TERMINATOR_PRIME, find_terminator, unstuff};
use super::reply::{self, Reply};
use super::session::{Flow, Session};
use super::stream::Fill;

enum Collected {
    Done(Vec<u8>),
    TooBig,
    Gone,
}

impl Session {
    pub(super) async fn data_command(&mut self) -> (Option<Reply>, Flow) {
        if let Some(refusal) = self.gate().await {
            return (Some(refusal), Flow::Continue);
        }
        let Some(tx) = self.tx.as_ref() else {
            return (Some(reply::bad_sequence()), Flow::Continue);
        };
        if tx.recipients.is_empty() {
            return (
                Some(Reply::new(554, "5.5.1", "No valid recipients")),
                Flow::Continue,
            );
        }
        self.conn
            .out()
            .extend_from_slice(b"354 Start mail input; end with <CRLF>.<CRLF>\r\n");
        if self.conn.flush().await.is_err() {
            return (None, Flow::Close);
        }
        match self.collect_data().await {
            Collected::Done(message) => self.finish(message).await,
            Collected::TooBig => {
                self.reset();
                (
                    Some(Reply::new(552, "5.3.4", "Message size exceeds the limit")),
                    Flow::Continue,
                )
            }
            Collected::Gone => (None, Flow::Close),
        }
    }

    async fn collect_data(&mut self) -> Collected {
        let limit = self.limits().max_message_bytes;
        let mut raw: Vec<u8> = TERMINATOR_PRIME.to_vec();
        let mut discarding = false;
        loop {
            let before = raw.len();
            let start = before.saturating_sub(TERMINATOR.len() - 1);
            raw.extend_from_slice(self.conn.pending());
            if let Some(at) = find_terminator(&raw[start..]) {
                let found = start + at;
                self.conn.consume(found + TERMINATOR.len() - before);
                if discarding {
                    return Collected::TooBig;
                }
                return Collected::Done(unstuff(&raw[TERMINATOR_PRIME.len()..found + 2]));
            }
            let taken = self.conn.pending().len();
            self.conn.consume(taken);
            if discarding || raw.len() > limit + TERMINATOR.len() {
                discarding = true;
                let keep = raw.len().saturating_sub(TERMINATOR.len() - 1);
                raw.drain(..keep);
            }
            if !self.more_data().await {
                return Collected::Gone;
            }
        }
    }

    async fn more_data(&mut self) -> bool {
        let wait = self.wait(self.limits().data_timeout);
        match self.conn.fill(wait).await {
            Fill::Data => {
                if self.conn.received > self.limits().max_session_bytes {
                    self.say(&Reply::new(
                        421,
                        "4.7.0",
                        "Transfer limit of the session reached",
                    ));
                    return false;
                }
                true
            }
            Fill::TimedOut => {
                self.say(&Reply::new(421, "4.4.2", "Timeout while receiving data"));
                false
            }
            Fill::Closed | Fill::Failed => false,
        }
    }

    pub(super) async fn bdat_command(
        &mut self,
        size: usize,
        is_last: bool,
    ) -> (Option<Reply>, Flow) {
        if let Some(refusal) = self.gate().await {
            return (Some(refusal), Flow::Continue);
        }
        let has_recipients = self.tx.as_ref().is_some_and(|tx| !tx.recipients.is_empty());
        if !has_recipients {
            return (Some(reply::bad_sequence()), Flow::Continue);
        }
        let have = self.bdat.as_ref().map_or(0, Vec::len);
        if have.saturating_add(size) > self.limits().max_message_bytes {
            self.reset();
            return (
                Some(Reply::new(552, "5.3.4", "Message size exceeds the limit")),
                Flow::Close,
            );
        }
        while self.conn.pending().len() < size {
            if !self.more_data().await {
                return (None, Flow::Close);
            }
        }
        let chunk = self.conn.pending()[..size].to_vec();
        self.conn.consume(size);
        let mut message = self.bdat.take().unwrap_or_default();
        message.extend_from_slice(&chunk);
        if is_last {
            return self.finish(message).await;
        }
        self.bdat = Some(message);
        (
            Some(Reply::new(250, "2.0.0", format!("{size} octets received"))),
            Flow::Continue,
        )
    }

    async fn finish(&mut self, message: Vec<u8>) -> (Option<Reply>, Flow) {
        self.bdat = None;
        let Some(tx) = self.tx.take() else {
            return (Some(reply::bad_sequence()), Flow::Continue);
        };
        self.messages += 1;
        let answer = self.process(tx, message).await;
        (Some(answer), Flow::Continue)
    }
}
