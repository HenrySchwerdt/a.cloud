use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::Account;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct Star {
    #[validate(required.message("required"))]
    is_starred: bool,
}

pub async fn update(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(star): Valid<Star>,
) -> Result<Redirect> {
    cloud
        .files
        .set_starred(account.user.id, id, star.is_starred)
        .await?;

    Ok(Redirect::back())
}
