use acloud_api::SearchAnswer;
use acloud_core::Cloud;
use acloud_core::search::Mode;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use super::global_search::{Term, request};
use crate::http::Result;
use crate::support::{Account, search_views};

const DEFAULT_LIMIT: u32 = 20;
const MAX_LIMIT: u32 = 50;
const INSTANT_LIMIT: u32 = 3;

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Query(term): Query<Term>,
    cloud: Inject<Cloud>,
) -> Result<Json<SearchAnswer>> {
    let limit =
        usize::try_from(term.limit.unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT)).unwrap_or(20);
    let found = cloud
        .search
        .search(&request(account.user.id, &term, Mode::Full, limit))
        .await?;

    Ok(Json(search_views::answer(&found, |offset| {
        offset.to_string()
    })))
}

pub async fn results(
    Authenticated(account): Authenticated<Account>,
    Query(term): Query<Term>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let asked = request(
        account.user.id,
        &term,
        Mode::Full,
        usize::try_from(DEFAULT_LIMIT).unwrap_or(20),
    );
    let query = asked.query.clone();
    let found = cloud.search.search(&asked).await?;
    let answer: SearchAnswer = search_views::answer(&found, |offset| offset.to_string());

    Ok(inertia::render("search/Results", props! { query, answer }))
}

pub async fn instant(
    Authenticated(account): Authenticated<Account>,
    Query(term): Query<Term>,
    cloud: Inject<Cloud>,
) -> Result<Json<SearchAnswer>> {
    let limit =
        usize::try_from(term.limit.unwrap_or(INSTANT_LIMIT).clamp(1, INSTANT_LIMIT)).unwrap_or(3);
    let found = cloud
        .search
        .search(&request(account.user.id, &term, Mode::Instant, limit))
        .await?;

    Ok(Json(search_views::answer(&found, |offset| {
        offset.to_string()
    })))
}
