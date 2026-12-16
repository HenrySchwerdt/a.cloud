use acloud_core::Cloud;
use acloud_core::agents::AgentSession;
use acloud_core::files::Entry;
use serde_json::{Value, json};

use crate::outcome::Refused;

pub struct Ctx<'a> {
    pub cloud: &'a Cloud,
    pub session: &'a AgentSession,
}

impl Ctx<'_> {
    pub fn user(&self) -> i64 {
        self.session.user_id
    }

    pub async fn allow(&self, node_id: i64) -> Result<(), Refused> {
        if self.cloud.agents.allows(self.session, node_id).await? {
            Ok(())
        } else {
            Err(Refused::outside())
        }
    }

    pub async fn allow_below(&self, node_id: i64) -> Result<(), Refused> {
        if self
            .cloud
            .agents
            .allows_below(self.session, node_id)
            .await?
        {
            return Ok(());
        }
        if self.cloud.agents.allows(self.session, node_id).await? {
            Err(Refused::Invalid(
                "a folder granted to this agent itself cannot be moved or trashed, only what is inside it".to_owned(),
            ))
        } else {
            Err(Refused::outside())
        }
    }

    pub async fn entry(&self, node_id: i64) -> Result<Entry, Refused> {
        self.allow(node_id).await?;
        Ok(self.cloud.files.find(self.user(), node_id).await?)
    }
}

pub fn describe(entry: &Entry) -> Value {
    json!({
        "id": entry.node.id,
        "name": entry.name,
        "type": if entry.node.is_dir { "folder" } else { "file" },
        "size": entry.node.size,
        "mime": entry.node.mime,
        "modified": entry.node.mtime,
    })
}
