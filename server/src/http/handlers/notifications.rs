use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, notification_feed};

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct ReadRequest {
    #[validate(max_length(40).message("max_length::max"))]
    id: Option<String>,
    #[validate(max_length(24).message("max_length::max"))]
    app: Option<String>,
}

pub async fn read(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<ReadRequest>,
) -> Result<Redirect> {
    notification_feed::mark_read(
        &cloud,
        account.user.id,
        input.id.as_deref(),
        input.app.as_deref(),
    )
    .await?;

    Ok(Redirect::back())
}
