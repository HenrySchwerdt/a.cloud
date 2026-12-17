use acloud_core::Cloud;

const WINDOW_SECONDS: i64 = 3600;

#[derive(Clone)]
pub struct Rate {
    cloud: Cloud,
    limit: i64,
}

impl Rate {
    pub fn new(cloud: Cloud, per_hour: u32) -> Self {
        Self {
            cloud,
            limit: i64::from(per_hour),
        }
    }

    pub async fn allows(&self, key: &str) -> bool {
        match self.cloud.mail.rate_count(key, WINDOW_SECONDS).await {
            Ok(count) => count < self.limit,
            Err(error) => {
                tracing::warn!(%error, "the sending limit could not be read");
                false
            }
        }
    }

    pub async fn add(&self, key: &str, amount: usize) {
        let amount = i64::try_from(amount).unwrap_or(i64::MAX);
        if let Err(error) = self.cloud.mail.rate_add(key, amount, WINDOW_SECONDS).await {
            tracing::warn!(%error, "the sending count could not be stored");
        }
    }
}
