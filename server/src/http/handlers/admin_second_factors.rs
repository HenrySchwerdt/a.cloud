use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;

pub async fn destroy(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Redirect> {
    cloud.users.find(id).await?;
    cloud.identity.factors.reset_all(id).await?;

    Ok(Redirect::back())
}
