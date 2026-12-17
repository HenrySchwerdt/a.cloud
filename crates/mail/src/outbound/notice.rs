use acloud_core::mail::{DeliveryOptions, NewQueued, QueueItem};
use bytes::Bytes;

use super::dsn::{self, Failure};
use super::worker::Worker;

impl Worker {
    pub(super) async fn send_notices(&self) {
        let items = match self.cloud.mail.claim_dsn_due(self.config.batch).await {
            Ok(items) => items,
            Err(error) => {
                tracing::warn!(%error, "the failed deliveries could not be read");
                return;
            }
        };
        for item in items {
            self.notify(item).await;
        }
    }

    async fn notify(&self, item: QueueItem) {
        if item.user_id.is_none() || item.envelope_from.is_empty() {
            return;
        }
        let failures: Vec<Failure> = item
            .recipients
            .iter()
            .filter(|r| r.status == "failed")
            .map(|r| Failure {
                recipient: r.address.clone(),
                reason: r.last_error.clone(),
            })
            .collect();
        let Some(original) = self.read_blob(&item.blob).await else {
            return;
        };
        let Some(report) = dsn::build(
            &self.config.hostname,
            &item.envelope_from,
            &failures,
            &original,
        ) else {
            return;
        };
        let local = self.cloud.mail.resolve_recipient(&item.envelope_from).await;
        let outcome = match local {
            Ok(Some(user)) => self
                .cloud
                .mail
                .deliver_with(&[user], Bytes::from(report), &DeliveryOptions::default())
                .await
                .map(|_| ()),
            Ok(None) => self
                .cloud
                .mail
                .enqueue(NewQueued {
                    user_id: None,
                    envelope_from: String::new(),
                    recipients: vec![item.envelope_from.clone()],
                    raw: Bytes::from(report),
                    dsn_needed: false,
                })
                .await
                .map(|_| ()),
            Err(error) => Err(error),
        };
        if let Err(error) = outcome {
            tracing::warn!(%error, queue_id = item.id, "a failure notice could not be stored");
            self.release(item.id).await;
        }
    }
}

impl Worker {
    async fn release(&self, queue_id: i64) {
        if let Err(error) = self.cloud.mail.release_dsn(queue_id).await {
            tracing::warn!(%error, queue_id, "a failure notice could not be released for a retry");
        }
    }
}
