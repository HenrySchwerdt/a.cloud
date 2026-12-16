use std::collections::BTreeMap;

use acloud_core::identity::{NewAuditEvent, Outcome};

use crate::extract::Session;
use crate::state::Matrix;

pub struct Entry<'a> {
    pub actor_id: Option<i64>,
    pub actor_name: &'a str,
    pub action: &'a str,
    pub outcome: Outcome,
    pub object_type: &'a str,
    pub object_id: &'a str,
    pub address: &'a str,
    pub details: &'a [(&'a str, &'a str)],
}

impl Matrix {
    pub async fn audit(&self, entry: Entry<'_>) {
        let event = NewAuditEvent {
            actor_id: entry.actor_id,
            actor_name: entry.actor_name.to_owned(),
            action: entry.action.to_owned(),
            outcome: entry.outcome,
            object_type: entry.object_type.to_owned(),
            object_id: entry.object_id.to_owned(),
            object_label: entry.object_id.to_owned(),
            ip: entry.address.to_owned(),
            user_agent: "matrix".to_owned(),
            details: entry
                .details
                .iter()
                .map(|(key, value)| ((*key).to_owned(), (*value).to_owned()))
                .collect::<BTreeMap<_, _>>(),
        };
        if let Err(error) = self.cloud.identity.audit.record(event).await {
            tracing::error!(%error, "the audit log could not be written");
        }
    }

    pub async fn audit_session(
        &self,
        session: &Session,
        action: &str,
        object_type: &str,
        object_id: &str,
        details: &[(&str, &str)],
    ) {
        self.audit(Entry {
            actor_id: Some(session.user_id),
            actor_name: &session.username,
            action,
            outcome: Outcome::Ok,
            object_type,
            object_id,
            address: &session.address,
            details,
        })
        .await;
    }
}
