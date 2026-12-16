use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, views};

const LIMIT: i64 = 100;

#[laravel::query]
pub struct Search {
    #[default]
    q: String,
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Query(search): Query<Search>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let query = search.q.trim().to_owned();
    let found = if query.is_empty() {
        Vec::new()
    } else {
        cloud.files.search(account.user.id, &query, LIMIT).await?
    };
    let entries = views::file_entries(&found);

    Ok(inertia::render(
        "files/Collection",
        props! { collection => "search", query, entries },
    ))
}
