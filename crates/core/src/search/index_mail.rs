use mail_parser::MessageParser;
use sqlx::FromRow;
use tokio::io::AsyncReadExt;

use super::locator::{Place, locate};
use super::store::NewDoc;
use super::text::{MAX_TEXT_BYTES, chunks};
use super::{Kind, Search};
use crate::Result;

const MAX_RAW_BYTES: u64 = 8 * 1024 * 1024;
pub const INDEXED_ROLES: &str = "b.role IS NULL OR b.role IN ('inbox', 'sent', 'archive')";

#[derive(FromRow)]
struct MessageRow {
    user_id: i64,
    blob: String,
    subject: String,
    from_text: String,
    sent_at: i64,
    sender_user: Option<i64>,
    live: bool,
}

pub fn strip_quotes_and_signature(text: &str) -> String {
    let mut out = String::new();
    for line in text.lines() {
        if line.trim_end() == "--" || line == "-- " {
            break;
        }
        if line.trim_start().starts_with('>') {
            continue;
        }
        out.push_str(line);
        out.push('\n');
    }
    out
}

impl Search {
    async fn mail_body(&self, blob: &str) -> Result<String> {
        let path = self.files.blobs().path(blob)?;
        let file = tokio::fs::File::open(path).await?;
        let mut bytes = Vec::new();
        file.take(MAX_RAW_BYTES).read_to_end(&mut bytes).await?;
        let Some(message) = MessageParser::default().parse(&bytes) else {
            return Ok(String::new());
        };
        let mut text = message
            .body_text(0)
            .map(|body| strip_quotes_and_signature(&body))
            .unwrap_or_default();
        text.truncate(text.floor_char_boundary(MAX_TEXT_BYTES));
        Ok(text)
    }

    pub(super) async fn index_mail(&self, id: i64) -> Result<()> {
        let row: Option<MessageRow> = sqlx::query_as(&format!(
            "SELECT m.user_id, m.blob, m.subject, m.from_text, m.sent_at,
                    (SELECT a.user_id FROM mail_addresses a JOIN mail_domains d ON d.id = a.domain_id
                     WHERE a.local_part || '@' || d.name = lower(m.from_address) LIMIT 1) AS sender_user,
                    EXISTS (SELECT 1 FROM mail_mailbox_messages mm JOIN mail_mailboxes b ON b.id = mm.mailbox_id
                            WHERE mm.message_id = m.id AND NOT mm.is_deleted AND ({INDEXED_ROLES})) AS live
             FROM mail_messages m WHERE m.id = $1"
        ))
        .bind(id)
        .fetch_optional(&self.db)
        .await?;
        let Some(row) = row.filter(|row| row.live) else {
            return self.drop_doc(Kind::Mail, id).await;
        };
        let body = self.mail_body(&row.blob).await?;
        let locators = vec![locate(Place::Mailbox, row.user_id)];
        let doc_id = self
            .store_doc(&NewDoc {
                kind: Kind::Mail,
                ref_id: id,
                title: row.subject.clone(),
                path: row.from_text.clone(),
                author_id: row.sender_user,
                modified_at: row.sent_at,
                locators: locators.clone(),
            })
            .await?;
        self.store_chunks(doc_id, Kind::Mail, &locators, &chunks(&body))
            .await
    }

    pub(super) async fn expand_mailbox(&self, mailbox: i64) -> Result<()> {
        sqlx::query(
            "SELECT search_touch(4::smallint, message_id, 1::smallint, 0::smallint, 0)
             FROM mail_mailbox_messages WHERE mailbox_id = $1",
        )
        .bind(mailbox)
        .execute(&self.db)
        .await?;
        Ok(())
    }
}
