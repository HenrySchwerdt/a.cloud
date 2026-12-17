use super::audit::{Audit, AuditEvent};
use crate::Result;

const MAX_PAGE: i64 = 200;

#[derive(Clone, Debug, Default)]
pub struct AuditFilter {
    pub actor: Option<String>,
    pub action: Option<String>,
    pub object: Option<String>,
    pub outcome: Option<String>,
    pub text: Option<String>,
    pub from: Option<i64>,
    pub to: Option<i64>,
    pub before_id: Option<i64>,
}

impl Audit {
    pub async fn search(&self, filter: &AuditFilter, limit: i64) -> Result<Vec<AuditEvent>> {
        Ok(sqlx::query_as(
            "SELECT * FROM audit_events
             WHERE ($1::text IS NULL OR strpos(lower(actor_name), lower($1)) > 0)
               AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM unnest(string_to_array($2, ',')) prefix WHERE starts_with(action, prefix)))
               AND ($3::text IS NULL OR strpos(lower(concat_ws(' ', object_type, object_id, object_label)), lower($3)) > 0)
               AND ($4::text IS NULL OR outcome = $4)
               AND ($5::text IS NULL OR strpos(lower(concat_ws(' ', actor_name, action, object_label, ip, details::text)), lower($5)) > 0)
               AND ($6::bigint IS NULL OR at >= $6)
               AND ($7::bigint IS NULL OR at <= $7)
               AND ($8::bigint IS NULL OR id < $8)
             ORDER BY id DESC LIMIT $9",
        )
        .bind(present(filter.actor.as_deref()))
        .bind(present(filter.action.as_deref()))
        .bind(present(filter.object.as_deref()))
        .bind(present(filter.outcome.as_deref()))
        .bind(present(filter.text.as_deref()))
        .bind(filter.from)
        .bind(filter.to)
        .bind(filter.before_id)
        .bind(limit.clamp(1, MAX_PAGE))
        .fetch_all(&self.db)
        .await?)
    }
}

fn present(value: Option<&str>) -> Option<&str> {
    value.map(str::trim).filter(|value| !value.is_empty())
}
