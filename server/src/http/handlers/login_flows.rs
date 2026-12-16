use acloud_api::LoginFlowView;
use acloud_core::Cloud;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::identity::confirm;
use crate::support::Account;

pub async fn show(
    Params(token): Params<String>,
    cloud: Inject<Cloud>,
) -> Result<laravel::inertia::Page> {
    let client_name = cloud.tokens.flow_client(&token).await?;
    let flow = LoginFlowView { client_name };

    Ok(inertia::render("auth/ConnectClient", props! { flow }))
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    Params(token): Params<String>,
    session: Session,
    cloud: Inject<Cloud>,
) -> Result<Response> {
    confirm::require(&session)?;
    let client_name = cloud.tokens.flow_client(&token).await?;
    cloud.tokens.grant_flow(&token, account.user.id).await?;

    inertia::flash("connected", client_name)?;

    Ok(Redirect::to("/files").into_response())
}
