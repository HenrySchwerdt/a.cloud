use std::collections::BTreeMap;

use super::{AdminNote, Home};
use crate::Result;

const BACKUP_MAX_AGE_SECONDS: i64 = 7 * 86_400;

impl Home {
    pub(super) async fn notes(&self, now: i64) -> Result<Vec<AdminNote>> {
        let last: Option<i64> = sqlx::query_scalar("SELECT max(finished_at) FROM backup_runs")
            .fetch_one(&self.db)
            .await?;
        let mut notes = Vec::new();
        match last {
            Some(at) if now - at <= BACKUP_MAX_AGE_SECONDS => {}
            Some(at) => notes.push(AdminNote {
                kind: "backup_old".to_owned(),
                details: BTreeMap::from([("days".to_owned(), ((now - at) / 86_400).to_string())]),
            }),
            None => notes.push(AdminNote {
                kind: "backup_old".to_owned(),
                details: BTreeMap::from([("days".to_owned(), "never".to_owned())]),
            }),
        }

        Ok(notes)
    }
}
