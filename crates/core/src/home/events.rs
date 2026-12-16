use super::{Home, Reader};
use crate::Result;
use crate::calendar::{EventView, LinkKind, Occurrence, day_span};

const MAX_ITEMS: usize = 12;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DayName {
    Today,
    Tomorrow,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HomeEvent {
    pub id: String,
    pub title: String,
    pub start_ms: i64,
    pub end_ms: i64,
    pub all_day: bool,
    pub location: String,
    pub join_url: Option<String>,
    pub color: String,
    pub finished: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HomeEvents {
    pub day: DayName,
    pub items: Vec<HomeEvent>,
    pub tomorrow: Option<HomeEvent>,
}

fn is_web(text: &str) -> bool {
    text.starts_with("https://") || text.starts_with("http://")
}

fn join_url(event: &EventView) -> Option<String> {
    if is_web(&event.fields.location) {
        return Some(event.fields.location.clone());
    }
    event
        .fields
        .links
        .values()
        .find(|link| link.kind == LinkKind::Chat && is_web(&link.href))
        .map(|link| link.href.clone())
}

fn item(event: &EventView, occurrence: &Occurrence, now_ms: i64) -> HomeEvent {
    HomeEvent {
        id: event.id.clone(),
        title: event.fields.title.clone(),
        start_ms: occurrence.start_ms,
        end_ms: occurrence.end_ms,
        all_day: event.fields.show_without_time,
        location: event.fields.location.clone(),
        join_url: join_url(event),
        color: event.fields.color.clone().unwrap_or_default(),
        finished: occurrence.end_ms <= now_ms,
    }
}

fn keep_one_finished(items: Vec<HomeEvent>) -> Vec<HomeEvent> {
    let last_finished = items.iter().rposition(|found| found.finished);
    let mut kept: Vec<HomeEvent> = items
        .into_iter()
        .enumerate()
        .filter(|(index, found)| !found.finished || Some(*index) == last_finished)
        .map(|(_, found)| found)
        .collect();
    kept.truncate(MAX_ITEMS);

    kept
}

impl Home {
    async fn items_between(
        &self,
        user: i64,
        from_ms: i64,
        to_ms: i64,
        now_ms: i64,
    ) -> Result<Vec<HomeEvent>> {
        let range = self.calendars.range(user, from_ms, to_ms, None).await?;
        let mut items: Vec<HomeEvent> = range
            .occurrences
            .iter()
            .filter_map(|occurrence| {
                range
                    .events
                    .iter()
                    .find(|event| event.id == occurrence.event_id)
                    .map(|event| item(event, occurrence, now_ms))
            })
            .collect();
        items.sort_by_key(|found| found.start_ms);

        Ok(items)
    }

    pub(super) async fn events(&self, reader: Reader<'_>, now: i64) -> Result<HomeEvents> {
        let (today, tomorrow, after) = day_span(reader.time_zone, now);
        let now_ms = now * 1000;
        let (today_items, next_items) = tokio::join!(
            self.items_between(reader.id, today * 1000, tomorrow * 1000, now_ms),
            self.items_between(reader.id, tomorrow * 1000, after * 1000, now_ms),
        );
        let today_items = today_items?;
        let next_items = next_items?;
        if today_items.is_empty() {
            return Ok(HomeEvents {
                day: DayName::Tomorrow,
                items: next_items.into_iter().take(MAX_ITEMS).collect(),
                tomorrow: None,
            });
        }

        Ok(HomeEvents {
            day: DayName::Today,
            items: keep_one_finished(today_items),
            tomorrow: next_items.into_iter().next(),
        })
    }
}
