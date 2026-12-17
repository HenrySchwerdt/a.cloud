use acloud_api::{NotificationPreferenceView, ProfileView};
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
    let user = account.user.id;
    let profile = ProfileView {
        time_zone: cloud.profiles.time_zone(user).await?,
        avatar_version: cloud.profiles.avatar_version(user).await?,
        preferences: cloud
            .profiles
            .preferences(user)
            .await?
            .into_iter()
            .map(|found| NotificationPreferenceView {
                app: found.app.to_owned(),
                enabled: found.enabled,
            })
            .collect(),
        has_password: cloud.identity.links.has_password(user).await?,
        can_edit_identity: cloud.identity.links.list(user).await?.is_empty(),
    };

    let found = cloud.mail.addresses(Some(user)).await?;
    let addresses = views(&cloud, &found).await?;

    Ok(inertia::render(
        "account/Profile",
        props! { profile, addresses },
    ))
}
