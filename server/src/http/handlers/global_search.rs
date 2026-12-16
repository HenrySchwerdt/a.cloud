use std::time::Duration;

use acloud_api::{IssueHitView, Person, SearchAnswer, WikiPageHit};
use acloud_core::Cloud;
use acloud_core::files::PlaceFilter;
use acloud_core::secret::unix_now;
use acloud_core::wiki::HitFilter;
use laravel::prelude::*;

use crate::http::Result;
use crate::http::handlers::calendar_search::hits;
use crate::support::calendar_views::convert;
use crate::support::{Account, places, views, wiki_views};

const PART_TIMEOUT: Duration = Duration::from_millis(400);
const DEFAULT_LIMIT: u32 = 5;
const MAX_LIMIT: u32 = 10;

#[laravel::query]
pub struct Term {
    #[default]
    q: String,
    limit: Option<u32>,
}

async fn within<T>(
    name: &str,
    part: impl Future<Output = Result<T>>,
) -> std::result::Result<T, String> {
    match tokio::time::timeout(PART_TIMEOUT, part).await {
        Ok(Ok(found)) => Ok(found),
        Ok(Err(_)) | Err(_) => {
            tracing::warn!(part = name, "a part of the search failed or took too long");
            Err(name.to_owned())
        }
    }
}

async fn people(cloud: &Cloud, me: i64, query: &str, limit: usize) -> Result<Vec<Person>> {
    let found = cloud
        .users
        .list(
            &query.to_lowercase(),
            i64::try_from(limit + 1).unwrap_or(6),
            0,
        )
        .await?;
    Ok(found
        .iter()
        .filter(|user| user.id != me && !user.is_disabled)
        .take(limit)
        .map(views::person)
        .collect())
}

async fn files(
    cloud: &Cloud,
    me: i64,
    query: &str,
    limit: usize,
) -> Result<Vec<acloud_api::FileEntry>> {
    let found = cloud
        .files
        .search_in(
            me,
            query,
            i64::try_from(limit).unwrap_or(5),
            PlaceFilter::Any,
        )
        .await?;
    let mut entries = views::file_entries(&found);
    places::fill(cloud, me, &mut entries).await;
    Ok(entries)
}

async fn events(
    cloud: &Cloud,
    me: i64,
    query: &str,
    limit: usize,
) -> Result<Vec<acloud_api::CalendarSearchHit>> {
    let found = cloud.calendars.search(me, query, limit, unix_now()).await?;
    hits(&found)
}

async fn pages(cloud: &Cloud, me: i64, query: &str, limit: usize) -> Result<Vec<WikiPageHit>> {
    let found = cloud
        .wiki
        .search(
            me,
            query,
            &HitFilter::default(),
            i64::try_from(limit).unwrap_or(5),
        )
        .await?;
    Ok(found.into_iter().map(wiki_views::hit).collect())
}

async fn issues(cloud: &Cloud, me: i64, query: &str, limit: usize) -> Result<Vec<IssueHitView>> {
    let found = cloud.projects.quick_search(me, query, limit).await?;
    convert(&found)
}

fn or_empty<T>(result: std::result::Result<Vec<T>, String>, late: &mut Vec<String>) -> Vec<T> {
    result.unwrap_or_else(|name| {
        late.push(name);
        Vec::new()
    })
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Query(term): Query<Term>,
    cloud: Inject<Cloud>,
) -> Result<Json<SearchAnswer>> {
    let query = term.q.trim().to_owned();
    let limit =
        usize::try_from(term.limit.unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT)).unwrap_or(5);
    let me = account.user.id;
    if query.is_empty() {
        return Ok(Json(SearchAnswer {
            files: Vec::new(),
            people: Vec::new(),
            events: Vec::new(),
            pages: Vec::new(),
            issues: Vec::new(),
            late: Vec::new(),
        }));
    }
    let (files, people, events, pages, issues) = tokio::join!(
        within("files", files(&cloud, me, &query, limit)),
        within("people", people(&cloud, me, &query, limit)),
        within("events", events(&cloud, me, &query, limit)),
        within("pages", pages(&cloud, me, &query, limit)),
        within("issues", issues(&cloud, me, &query, limit)),
    );
    let mut late = Vec::new();
    let answer = SearchAnswer {
        files: or_empty(files, &mut late),
        people: or_empty(people, &mut late),
        events: or_empty(events, &mut late),
        pages: or_empty(pages, &mut late),
        issues: or_empty(issues, &mut late),
        late: Vec::new(),
    };

    Ok(Json(SearchAnswer { late, ..answer }))
}
