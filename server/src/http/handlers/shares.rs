use acloud_api::ShareView;
use acloud_core::Cloud;
use acloud_core::shares::{PasswordChange, ShareTerms};
use laravel::hash::Password;
use laravel::prelude::*;

use super::file_shares::{RoleName, permissions};
use crate::http::{Failure, Result};
use crate::support::{Account, views};

#[derive(Clone, Copy, Debug, serde::Deserialize, serde::Serialize, Enum)]
#[serde(rename_all = "lowercase")]
pub enum PasswordAction {
    Keep,
    Clear,
    Set,
}

#[laravel::input]
pub struct PasswordInput {
    #[validate(required.message("required"))]
    kind: PasswordAction,
    password: Option<Password>,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct ShareChanges {
    #[validate(required.message("required"))]
    role: RoleName,
    expires_at: Option<i64>,
    #[validate(required.message("required"))]
    password: PasswordInput,
}

pub async fn update(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(changes): Valid<ShareChanges>,
) -> Result<Json<ShareView>> {
    let password = match (changes.password.kind, changes.password.password) {
        (PasswordAction::Keep, _) => PasswordChange::Keep,
        (PasswordAction::Clear, _) => PasswordChange::Clear,
        (PasswordAction::Set, Some(password)) => PasswordChange::Set(password.as_str().to_owned()),
        (PasswordAction::Set, None) => {
            return Err(Failure::invalid("password", "password_required"));
        }
    };
    let terms = ShareTerms {
        permissions: permissions(changes.role),
        expires_at: changes.expires_at,
        password,
    };
    let share = cloud.shares.update(account.user.id, id, terms).await?;

    Ok(Json(views::share(&share, &laravel::config().app.url)))
}

pub async fn destroy(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Response> {
    cloud.shares.delete(account.user.id, id).await?;

    Ok(StatusCode::NO_CONTENT.into_response())
}
