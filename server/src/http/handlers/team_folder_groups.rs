use acloud_core::Cloud;
use acloud_core::teams::Role;
use laravel::prelude::*;

use crate::http::{Failure, Result};

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct GroupRole {
    #[validate(required)]
    group_id: i64,
    #[validate(required)]
    role: String,
}

pub async fn update(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<GroupRole>,
) -> Result<Redirect> {
    let permissions = Role::parse(&input.role)
        .and_then(Role::permissions)
        .ok_or_else(|| Failure::invalid("role", "use viewer, editor or manager"))?;
    cloud
        .teams
        .set_group(id, input.group_id, permissions)
        .await?;

    Ok(Redirect::back())
}

pub async fn destroy(
    Params((id, group)): Params<(i64, i64)>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud.teams.remove_group(id, group).await?;

    Ok(Redirect::back())
}
