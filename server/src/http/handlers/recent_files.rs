use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, places, views};

const LIMIT: i64 = 100;

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let mut entries = views::file_entries(&cloud.files.recent(account.user.id, LIMIT).await?);
    places::fill(&cloud, account.user.id, &mut entries).await;

    Ok(inertia::render(
        "files/Collection",
        props! { collection => "recent", entries },
    ))
}
