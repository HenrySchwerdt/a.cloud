use std::collections::HashSet;

use super::{Kind, Search};
use crate::Result;
use crate::secret::unix_now;

const FILES: &str = "SELECT n.id FROM nodes n
    WHERE n.id = ANY($2) AND n.parent_id IS NOT NULL AND n.trashed_at IS NULL
      AND node_is_reachable(n.id)
      AND (n.owner_id = $1 OR share_bits($1, n.id, $3) > 0)";
const WIKI: &str = "SELECT p.id FROM wiki_pages p JOIN wiki_spaces s ON s.id = p.space_id
    WHERE p.id = ANY($2) AND p.state = 'current' AND s.state = 'current'
      AND p.published_version IS NOT NULL AND wiki_page_role(p.id, $1) > 0";
const ISSUES: &str =
    "SELECT i.id FROM issues i WHERE i.id = ANY($2) AND project_role($1, i.project_id) > 0";
const EVENTS: &str = "SELECT o.id FROM dav_objects o JOIN dav_collections c ON c.id = o.collection_id
    JOIN users u ON u.id = c.owner_id
    WHERE o.id = ANY($2) AND o.component = $3
      AND (c.owner_id = $1 OR (NOT u.is_disabled AND o.class = 'PUBLIC' AND EXISTS (
            SELECT 1 FROM dav_shares s WHERE s.collection_id = c.id
              AND s.role IN ('view', 'edit', 'manage')
              AND (s.user_id = $1 OR s.group_id IN (SELECT group_id FROM group_members WHERE user_id = $1)))))";
const PEOPLE: &str =
    "SELECT u.id FROM users u WHERE u.id = ANY($2) AND NOT u.is_disabled AND NOT u.is_team";

impl Search {
    pub async fn verify(&self, kind: Kind, user: i64, ids: &[i64]) -> Result<HashSet<i64>> {
        if ids.is_empty() {
            return Ok(HashSet::new());
        }
        let query = match kind {
            Kind::File => sqlx::query_scalar(FILES)
                .bind(user)
                .bind(ids)
                .bind(unix_now()),
            Kind::Wiki => sqlx::query_scalar(WIKI).bind(user).bind(ids),
            Kind::Issue => sqlx::query_scalar(ISSUES).bind(user).bind(ids),
            Kind::Event => sqlx::query_scalar(EVENTS)
                .bind(user)
                .bind(ids)
                .bind("VEVENT"),
            Kind::Contact => sqlx::query_scalar(EVENTS)
                .bind(user)
                .bind(ids)
                .bind("VCARD"),
            Kind::Person => sqlx::query_scalar(PEOPLE).bind(user).bind(ids),
            Kind::Mail | Kind::Chat => return Ok(HashSet::new()),
        };
        Ok(query.fetch_all(&self.db).await?.into_iter().collect())
    }
}
