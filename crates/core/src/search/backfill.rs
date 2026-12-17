use super::Search;
use crate::Result;

pub const BATCH: i64 = 1000;
pub const MAX_PENDING: i64 = 5000;

struct Source {
    kind: &'static str,
    select: &'static str,
}

const SOURCES: [Source; 6] = [
    Source {
        kind: "files",
        select: "SELECT 1::smallint, id FROM nodes WHERE id > $1 AND parent_id IS NOT NULL ORDER BY id LIMIT $2",
    },
    Source {
        kind: "wiki",
        select: "SELECT 2::smallint, id FROM wiki_pages WHERE id > $1 ORDER BY id LIMIT $2",
    },
    Source {
        kind: "issues",
        select: "SELECT 3::smallint, id FROM issues WHERE id > $1 ORDER BY id LIMIT $2",
    },
    Source {
        kind: "calendar and contacts",
        select: "SELECT (CASE component WHEN 'VEVENT' THEN 6 ELSE 7 END)::smallint, id FROM dav_objects
                 WHERE id > $1 AND component IN ('VEVENT', 'VCARD') ORDER BY id LIMIT $2",
    },
    Source {
        kind: "mail",
        select: "SELECT 4::smallint, id FROM mail_messages WHERE id > $1 ORDER BY id LIMIT $2",
    },
    Source {
        kind: "chat",
        select: "SELECT 5::smallint, stream_pos FROM chat_events
                 WHERE stream_pos > $1 AND event_type = 'm.room.message' ORDER BY stream_pos LIMIT $2",
    },
];

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Cursor {
    source: usize,
    last: i64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Step {
    pub queued: i64,
    pub next: Option<Cursor>,
}

impl Cursor {
    pub fn label(self) -> &'static str {
        SOURCES
            .get(self.source)
            .map_or("done", |source| source.kind)
    }
}

impl Search {
    pub async fn backfill_step(&self, at: Cursor, batch: i64) -> Result<Step> {
        let Some(source) = SOURCES.get(at.source) else {
            return Ok(Step {
                queued: 0,
                next: None,
            });
        };
        let queued: Vec<(i64,)> = sqlx::query_as(&format!(
            "WITH picked(kind, id) AS ({}) SELECT picked.id FROM picked,
             LATERAL search_touch(picked.kind, picked.id, 1::smallint, 0::smallint, 0) ORDER BY picked.id",
            source.select
        ))
        .bind(at.last)
        .bind(batch)
        .fetch_all(&self.db)
        .await?;
        let next = match queued.last() {
            Some((last,)) if i64::try_from(queued.len()).unwrap_or(0) >= batch => Cursor {
                source: at.source,
                last: *last,
            },
            _ => Cursor {
                source: at.source + 1,
                last: 0,
            },
        };
        Ok(Step {
            queued: i64::try_from(queued.len()).unwrap_or(0),
            next: (next.source < SOURCES.len()).then_some(next),
        })
    }

    pub async fn backfill_pending(&self) -> Result<i64> {
        Ok(self.backlog().await?.pending)
    }

    pub async fn backfill_all(&self) -> Result<i64> {
        let (mut cursor, mut total) = (Some(Cursor::default()), 0);
        while let Some(at) = cursor {
            let step = self.backfill_step(at, BATCH).await?;
            total += step.queued;
            cursor = step.next;
        }
        Ok(total)
    }
}
