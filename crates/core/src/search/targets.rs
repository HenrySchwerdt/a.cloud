use std::collections::HashMap;

use serde::Serialize;

use super::fuse::Fused;
use super::{Kind, Search};
use crate::Result;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Target {
    None,
    File {
        parent: Option<i64>,
        folder: bool,
    },
    Issue {
        project_key: String,
        key: String,
    },
    Mail {
        mailbox: i64,
        thread: i64,
        mailbox_name: String,
    },
    Chat {
        room: String,
        room_name: Option<String>,
    },
}

fn ids_of(verified: &[Fused], kind: Kind) -> Vec<i64> {
    verified
        .iter()
        .filter(|f| f.kind == kind.code())
        .map(|f| f.ref_id)
        .collect()
}

impl Search {
    pub(super) async fn targets(
        &self,
        user: i64,
        verified: &[Fused],
    ) -> Result<HashMap<(i16, i64), Target>> {
        let mut found = HashMap::new();
        self.file_targets(&ids_of(verified, Kind::File), &mut found)
            .await?;
        self.issue_targets(&ids_of(verified, Kind::Issue), &mut found)
            .await?;
        self.mail_targets(user, &ids_of(verified, Kind::Mail), &mut found)
            .await?;
        self.chat_targets(&ids_of(verified, Kind::Chat), &mut found)
            .await?;
        Ok(found)
    }

    async fn file_targets(
        &self,
        ids: &[i64],
        found: &mut HashMap<(i16, i64), Target>,
    ) -> Result<()> {
        let rows: Vec<(i64, Option<i64>, bool)> =
            sqlx::query_as("SELECT id, parent_id, is_dir FROM nodes WHERE id = ANY($1)")
                .bind(ids)
                .fetch_all(&self.db)
                .await?;
        for (id, parent, folder) in rows {
            found.insert((Kind::File.code(), id), Target::File { parent, folder });
        }
        Ok(())
    }

    async fn issue_targets(
        &self,
        ids: &[i64],
        found: &mut HashMap<(i16, i64), Target>,
    ) -> Result<()> {
        let rows: Vec<(i64, String, String)> = sqlx::query_as(
            "SELECT i.id, p.key, p.key || '-' || i.number FROM issues i
             JOIN projects p ON p.id = i.project_id WHERE i.id = ANY($1)",
        )
        .bind(ids)
        .fetch_all(&self.db)
        .await?;
        for (id, project_key, key) in rows {
            found.insert((Kind::Issue.code(), id), Target::Issue { project_key, key });
        }
        Ok(())
    }

    async fn mail_targets(
        &self,
        user: i64,
        ids: &[i64],
        found: &mut HashMap<(i16, i64), Target>,
    ) -> Result<()> {
        let rows: Vec<(i64, i64, i64, String)> = sqlx::query_as(
            "SELECT m.id, place.mailbox_id, m.thread_id, place.name FROM mail_messages m
             JOIN LATERAL (SELECT mm.mailbox_id, b.name FROM mail_mailbox_messages mm
                           JOIN mail_mailboxes b ON b.id = mm.mailbox_id
                           WHERE mm.message_id = m.id AND NOT mm.is_deleted AND b.user_id = $2
                             AND (b.role IS NULL OR b.role IN ('inbox', 'sent', 'archive'))
                           ORDER BY mm.mailbox_id LIMIT 1) place ON TRUE
             WHERE m.id = ANY($1) AND m.user_id = $2",
        )
        .bind(ids)
        .bind(user)
        .fetch_all(&self.db)
        .await?;
        for (id, mailbox, thread, mailbox_name) in rows {
            found.insert(
                (Kind::Mail.code(), id),
                Target::Mail {
                    mailbox,
                    thread,
                    mailbox_name,
                },
            );
        }
        Ok(())
    }

    async fn chat_targets(
        &self,
        ids: &[i64],
        found: &mut HashMap<(i16, i64), Target>,
    ) -> Result<()> {
        let rows: Vec<(i64, String, Option<String>)> = sqlx::query_as(
            "SELECT e.stream_pos, e.room_id,
                    (SELECT n.content ->> 'name' FROM chat_current_state s
                     JOIN chat_events n ON n.event_id = s.event_id
                     WHERE s.room_id = e.room_id AND s.event_type = 'm.room.name' AND s.state_key = '')
             FROM chat_events e WHERE e.stream_pos = ANY($1)",
        )
        .bind(ids)
        .fetch_all(&self.db)
        .await?;
        for (id, room, room_name) in rows {
            let room_name = room_name.filter(|name| !name.is_empty());
            found.insert((Kind::Chat.code(), id), Target::Chat { room, room_name });
        }
        Ok(())
    }
}
