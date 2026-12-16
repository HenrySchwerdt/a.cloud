use acloud_api::FolderView;
use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::listing::Listing;
use crate::support::{Account, folder_view};

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    Query(listing): Query<Listing>,
    cloud: Inject<Cloud>,
) -> Result<Json<FolderView>> {
    Ok(Json(
        folder_view::folder_view(&cloud, account.user.id, id, &listing.page()).await?,
    ))
}
