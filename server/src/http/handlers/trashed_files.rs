use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, views};

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let entries = views::file_entries(&cloud.files.trashed(account.user.id).await?);

    Ok(inertia::render(
        "files/Collection",
        props! { collection => "trash", entries },
    ))
}

pub async fn destroy(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud.files.empty_trash(account.user.id).await?;

    Ok(Redirect::back())
}
