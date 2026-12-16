use acloud_core::Cloud;
use acloud_core::users::NewUser;
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::Account;

#[laravel::input]
#[validate(anyone)]
#[serde(rename_all = "camelCase")]
pub struct NewAdministrator {
    #[validate(required.message("required"), max_length(64).message("max_length::max"))]
    username: String,
    #[validate(max_length(120).message("max_length::max"))]
    display_name: Option<String>,
    #[validate(required.message("required"))]
    password: Password,
}

pub async fn create(cloud: Inject<Cloud>) -> Result<Response> {
    if cloud.users.count().await? > 0 {
        return Ok(Redirect::to("/login").into_response());
    }

    Ok(inertia::render("auth/Setup", ()).into_response())
}

pub async fn store(
    auth: Auth<Account>,
    session: Session,
    cloud: Inject<Cloud>,
    Valid(input): Valid<NewAdministrator>,
) -> Result<Redirect> {
    let user = cloud
        .users
        .create_first_admin(NewUser {
            username: input.username,
            display_name: input.display_name.unwrap_or_default(),
            email: None,
            password: input.password.as_str().to_owned(),
            is_admin: true,
            quota_bytes: None,
        })
        .await?;
    let credentials = cloud.users.credentials(user.id).await?;
    auth.login(&Account::from(credentials)).await?;
    crate::identity::confirm::mark(&session);

    Ok(Redirect::to("/files"))
}
