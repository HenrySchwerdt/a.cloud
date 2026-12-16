use acloud_core::mail::AppendOptions;
use bytes::Bytes;

use super::command::AppendItem;
use super::connection::{Connection, Handled};
use super::errors::core_reply;
use super::response::Reply;
use super::store::to_flags;
use super::view::uid_set_text;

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
    pub async fn cmd_append(&mut self, name: &str, items: Vec<AppendItem>) -> Handled {
        let mailbox = match self.find_mailbox(name).await {
            Ok(mailbox) => mailbox,
            Err(reply) if reply.code.as_deref() == Some("NONEXISTENT") => {
                return Ok(Reply::no_code("TRYCREATE", "no such mailbox"));
            }
            Err(reply) => return Ok(reply),
        };
        if items.iter().any(|item| item.message.is_empty()) {
            return Ok(Reply::no("a message is empty"));
        }
        let mut uids = Vec::new();
        let mut validity = 0;
        for item in items {
            let converted = to_crlf(&item.message);
            let options = AppendOptions {
                flags: to_flags(&item.flags),
                internal_date: item.date,
            };
            let outcome = self
                .ctx
                .cloud
                .mail
                .append(self.uid(), mailbox.id, Bytes::from(converted), options)
                .await;
            match outcome {
                Ok(appended) => {
                    validity = appended.uidvalidity;
                    uids.push(appended.uid);
                }
                Err(error) => {
                    let _ = self
                        .ctx
                        .cloud
                        .mail
                        .remove_messages(self.uid(), mailbox.id, &uids)
                        .await;
                    return Ok(core_reply(&error));
                }
            }
        }
        Ok(Reply::ok_code(
            format!("APPENDUID {validity} {}", uid_set_text(&uids)),
            "APPEND completed",
        ))
    }
}
