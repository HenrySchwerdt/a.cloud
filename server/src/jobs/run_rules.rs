use acloud_core::Cloud;
use laravel::prelude::Inject;
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct RunRules {
    pub issue: i64,
    pub event: String,
}

#[job]
impl RunRules {
    async fn handle(self, cloud: Inject<Cloud>) -> laravel::Result<()> {
        cloud.projects.apply_rules(self.issue, &self.event).await?;

        Ok(())
    }
}
