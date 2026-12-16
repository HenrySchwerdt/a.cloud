use super::checks::check_calendar;
use super::service::Calendars;
use crate::Result;
use crate::collections::{Collection, CollectionPatch, Kind, NewCollection};
use crate::secret::random_token;

impl Calendars {
    pub async fn create_calendar(
        &self,
        user: i64,
        name: &str,
        color: &str,
        time_zone: Option<&str>,
    ) -> Result<Collection> {
        check_calendar(Some(name), Some(color), time_zone)?;
        let new = NewCollection {
            uri: random_token(12).to_lowercase(),
            display_name: name.to_owned(),
            description: String::new(),
            color: color.to_owned(),
            timezone: time_zone.unwrap_or_default().to_owned(),
            components: vec!["VEVENT".to_owned()],
        };
        self.collections.create(user, Kind::Calendar, new).await
    }

    pub async fn update_calendar(
        &self,
        user: i64,
        uri: &str,
        name: Option<&str>,
        color: Option<&str>,
        time_zone: Option<&str>,
    ) -> Result<Collection> {
        check_calendar(name, color, time_zone)?;
        let patch = CollectionPatch {
            display_name: name.map(str::to_owned),
            description: None,
            color: color.map(str::to_owned),
            timezone: time_zone.map(str::to_owned),
        };
        self.collections
            .update(user, Kind::Calendar, uri, patch)
            .await
    }

    pub async fn delete_calendar(&self, user: i64, uri: &str) -> Result<()> {
        self.collections.delete(user, Kind::Calendar, uri).await
    }
}
