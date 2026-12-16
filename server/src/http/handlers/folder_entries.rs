use acloud_api::FileList;
use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::listing::Listing;
use crate::support::{Account, views};

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    Query(listing): Query<Listing>,
    cloud: Inject<Cloud>,
) -> Result<Json<FileList>> {
    let window = cloud
        .files
        .children_window(account.user.id, id, &listing.page())
        .await?;

    Ok(Json(FileList {
        entries: views::file_entries(&window.entries),
        next: window.next,
    }))
}
