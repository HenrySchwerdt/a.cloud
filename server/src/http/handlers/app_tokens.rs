use acloud_api::{AppTokenView, CreatedAppToken};
use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::identity::confirm;
use crate::support::{Account, views};

#[laravel::input]
#[validate(authenticated)]
pub struct NewToken {
    #[validate(required.message("required"), max_length(120).message("max_length::max"))]
    name: String,
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let tokens: Vec<AppTokenView> = cloud
        .tokens
        .list(account.user.id)
        .await?
        .iter()
        .map(views::token)
        .collect();

    Ok(inertia::render("account/Apps", props! { tokens }))
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    session: Session,
    cloud: Inject<Cloud>,
    Valid(input): Valid<NewToken>,
) -> Result<Response> {
    confirm::require(&session)?;
    let (token, secret) = cloud.tokens.issue(account.user.id, &input.name).await?;
    let created = CreatedAppToken {
        token: views::token(&token),
        secret,
    };

    Ok((StatusCode::CREATED, Json(created)).into_response())
}

pub async fn destroy(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud.tokens.revoke(account.user.id, id).await?;

    Ok(Redirect::back())
}
