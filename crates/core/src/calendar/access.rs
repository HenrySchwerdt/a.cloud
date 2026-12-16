use super::service::Calendars;
use crate::Result;
use crate::collections::{Kind, Target};

impl Calendars {
    pub(super) async fn target(&self, user: i64, home: &str) -> Result<Target> {
        self.collections.target(user, Kind::Calendar, home).await
    }

    pub async fn home_of(&self, user: i64, owner: i64, uri: &str) -> Result<String> {
        if owner == user {
            return Ok(uri.to_owned());
        }
        let name = self.collections.username_of(owner).await?;
        Ok(crate::collections::home_uri(uri, &name))
    }
}
