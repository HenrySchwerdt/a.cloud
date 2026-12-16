use acloud_core::Cloud;
use laravel::hash::Password;
use laravel::prelude::*;

use crate::http::{Failure, Result};

#[laravel::input]
#[validate(authenticated)]
pub struct Reset {
    #[validate(required.message("required"))]
    password: Password,
}

pub async fn update(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<Reset>,
) -> Result<Redirect> {
    cloud
        .users
        .set_password(id, input.password.as_str().to_owned())
        .await
        .map_err(|error| Failure::on_field(error, "password"))?;

    Ok(Redirect::back())
}
