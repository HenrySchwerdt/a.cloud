use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct Members {
    user_ids: Vec<i64>,
}

pub async fn update(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<Members>,
) -> Result<Redirect> {
    cloud.groups.set_members(id, &input.user_ids).await?;

    Ok(Redirect::back())
}
