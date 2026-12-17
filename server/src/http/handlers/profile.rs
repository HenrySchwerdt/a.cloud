use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::http::handlers::admin_mail_addresses::views;
use crate::support::Account;

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let found = cloud.mail.addresses(Some(account.user.id)).await?;
    let addresses = views(&cloud, &found).await?;

    Ok(inertia::render("account/Profile", props! { addresses }))
}
