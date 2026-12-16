use serde::{Deserialize, Serialize};
use ts_rs::{Config, ExportError, TS};

use crate::account::Person;
use crate::calendar::CalendarEventView;
use crate::calendar_requests::Occurrence;
use crate::files::FileEntry;
use crate::projects_more::IssueHitView;
use crate::wiki::WikiPageHit;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct CalendarSearchHit {
    pub event: CalendarEventView,
    pub occurrence: Occurrence,
    pub is_past: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct CalendarSearchAnswer {
    pub hits: Vec<CalendarSearchHit>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SearchAnswer {
    pub files: Vec<FileEntry>,
    pub people: Vec<Person>,
    pub events: Vec<CalendarSearchHit>,
    pub pages: Vec<WikiPageHit>,
    pub issues: Vec<IssueHitView>,
    pub late: Vec<String>,
}

pub fn export_search_types(config: &Config) -> Result<(), ExportError> {
    CalendarSearchHit::export_all(config)?;
    CalendarSearchAnswer::export_all(config)?;
    SearchAnswer::export_all(config)?;
    Ok(())
}
