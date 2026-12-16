use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::listing::Listing;
use crate::support::{Account, folder_view};

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct NewFolder {
    #[validate(required.message("required"), min_value(1).message("min_value::min"))]
    parent_id: i64,
    #[validate(required.message("required"), max_length(255).message("max_length::max"))]
    name: String,
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Query(listing): Query<Listing>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let root = cloud.files.root(account.user.id).await?;
    let view =
        folder_view::folder_view(&cloud, account.user.id, root.node.id, &listing.page()).await?;

    Ok(inertia::render("files/Folder", props! { view }))
}

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    Query(listing): Query<Listing>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let view = folder_view::folder_view(&cloud, account.user.id, id, &listing.page()).await?;

    Ok(inertia::render("files/Folder", props! { view }))
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<NewFolder>,
) -> Result<Redirect> {
    cloud
        .files
        .create_dir(account.user.id, input.parent_id, &input.name)
        .await
        .map_err(|error| crate::http::Failure::on_field(error, "name"))?;

    Ok(Redirect::back())
}
