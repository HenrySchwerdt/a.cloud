use acloud_core::Cloud;
use laravel::prelude::Inject;

pub async fn remind_due(cloud: Inject<Cloud>) -> laravel::Result<()> {
    let reminded = cloud.projects.remind_due().await?;
    tracing::info!(reminded, "project due-date reminders sent");
    Ok(())
}
