use acloud_core::Cloud;
use laravel::prelude::Inject;

use crate::support::calendar_feed;

pub async fn refresh_feeds(cloud: Inject<Cloud>) -> laravel::Result<()> {
    let refreshed = calendar_feed::refresh_due(&cloud).await?;
    if refreshed > 0 {
        tracing::info!(refreshed, "calendar subscriptions refreshed");
    }
    Ok(())
}
