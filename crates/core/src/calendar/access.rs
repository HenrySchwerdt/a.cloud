use super::service::Calendars;
use crate::Result;
use crate::collections::{Kind, Target};

impl Calendars {
    pub(super) async fn target(&self, user: i64, home: &str) -> Result<Target> {
        self.collections.target(user, Kind::Calendar, home).await
    }
}
