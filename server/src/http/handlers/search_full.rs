use acloud_api::SearchAnswer;
use acloud_core::Cloud;
use acloud_core::search::Mode;
use laravel::prelude::*;

use super::global_search::{Term, request};
use crate::http::Result;
use crate::support::{Account, search_views};

const DEFAULT_LIMIT: u32 = 20;
const MAX_LIMIT: u32 = 50;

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
