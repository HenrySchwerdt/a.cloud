use serde::Serialize;

use super::Projects;
use super::model::{FixVersion, Role};
use crate::Result;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Release {
    #[serde(flatten)]
    pub version: FixVersion,
    pub total: i64,
    pub done: i64,
}

impl Projects {
    pub async fn releases(&self, user: i64, project: i64) -> Result<Vec<Release>> {
        self.require(user, project, Role::Viewer).await?;
        let rows: Vec<(i64, String, Option<String>, Option<String>, String, bool, bool, i64, i64)> =
            sqlx::query_as(
                "SELECT v.id, v.name, v.start_date, v.release_date, v.description, v.released, v.archived,
                        count(i.id), count(i.id) FILTER (WHERE s.category = 'done')
                 FROM fix_versions v
                 LEFT JOIN issue_versions iv ON iv.version_id = v.id
                 LEFT JOIN issues i ON i.id = iv.issue_id
                 LEFT JOIN statuses s ON s.id = i.status_id
                 WHERE v.project_id = $1
                 GROUP BY v.id ORDER BY v.archived, v.released, v.release_date NULLS LAST, v.id",
            )
            .bind(project)
            .fetch_all(&self.db)
            .await?;
        Ok(rows
            .into_iter()
            .map(
                |(
                    id,
                    name,
                    start_date,
                    release_date,
                    description,
                    released,
                    archived,
                    total,
                    done,
                )| Release {
                    version: FixVersion {
                        id,
                        name,
                        start_date,
                        release_date,
                        description,
                        released,
                        archived,
                    },
                    total,
                    done,
                },
            )
            .collect())
    }
}
