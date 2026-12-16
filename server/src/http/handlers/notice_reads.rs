use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::Account;

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud
        .identity
        .notices
        .mark_all_read(account.user.id)
        .await?;

    Ok(Redirect::back())
}
