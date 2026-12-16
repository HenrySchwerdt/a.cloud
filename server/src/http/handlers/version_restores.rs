use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::Account;

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud.files.restore_version(account.user.id, id).await?;

    Ok(Redirect::back())
}
