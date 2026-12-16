use acloud_core::mail::AppendOptions;
use bytes::Bytes;

use super::connection::{Connection, Handled};
use super::errors::core_reply;
use super::response::Reply;
use super::store::to_flags;

pub fn to_crlf(input: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(input.len() + input.len() / 40);
    let mut previous = 0_u8;
    for &byte in input {
        if byte == b'\n' && previous != b'\r' {
            out.push(b'\r');
        }
        out.push(byte);
        previous = byte;
    }
    out
}

impl Connection {
    pub async fn cmd_append(
        &mut self,
        name: &str,
        flags: &[String],
        date: Option<i64>,
        message: Vec<u8>,
    ) -> Handled {
        let mailbox = match self.find_mailbox(name).await {
            Ok(mailbox) => mailbox,
            Err(reply) if reply.code.as_deref() == Some("NONEXISTENT") => {
                return Ok(Reply::no_code("TRYCREATE", "no such mailbox"));
            }
            Err(reply) => return Ok(reply),
        };
        let converted = to_crlf(&message);
        drop(message);
        if converted.len() > self.ctx.limits.message_bytes {
            return Ok(Reply::no_code("TOOBIG", "message too large"));
        }
        let options = AppendOptions {
            flags: to_flags(flags),
            internal_date: date,
        };
        let outcome = self
            .ctx
            .cloud
            .mail
            .append(self.uid(), mailbox.id, Bytes::from(converted), options)
            .await;
        Ok(match outcome {
            Ok(appended) => Reply::ok_code(
                format!("APPENDUID {} {}", appended.uidvalidity, appended.uid),
                "APPEND completed",
            ),
            Err(error) => core_reply(&error),
        })
    }
}
