use std::collections::{BTreeMap, HashMap};
use std::sync::{Arc, Mutex, PoisonError};

use acloud_core::Cloud;
use acloud_core::mail::{QueueItem, parse_address};
use futures_util::TryStreamExt;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;

use super::Outcome;
use super::config::DeliveryConfig;
use super::dkim::{self, Signing};
use super::route::{self, Target};
use super::send::{self, Delivery};
use crate::smtp::Shutdown;
use crate::smtp::headers::first_value;

#[derive(Clone)]
pub struct Worker {
    pub(super) cloud: Cloud,
    pub(super) config: Arc<DeliveryConfig>,
    shutdown: Shutdown,
    global: Arc<Semaphore>,
    domains: Arc<Mutex<HashMap<String, Arc<Semaphore>>>>,
}

impl Worker {
    pub fn new(cloud: Cloud, config: Arc<DeliveryConfig>, shutdown: Shutdown) -> Self {
        Self {
            global: Arc::new(Semaphore::new(config.max_concurrent.max(1))),
            domains: Arc::default(),
            cloud,
            config,
            shutdown,
        }
    }

    pub fn config(&self) -> Arc<DeliveryConfig> {
        Arc::clone(&self.config)
    }

    pub async fn run(&self) {
        let mut shutdown = self.shutdown.clone();
        while !shutdown.is_requested() {
            let handled = self.run_once().await;
            if handled == 0 {
                tokio::select! {
                    () = shutdown.wait() => {}
                    () = tokio::time::sleep(self.config.poll_interval) => {}
                }
            }
        }
    }

    pub async fn run_once(&self) -> usize {
        let items = match self.cloud.mail.claim_due(self.config.batch).await {
            Ok(items) => items,
            Err(error) => {
                tracing::warn!(%error, "the outbound queue could not be read");
                return 0;
            }
        };
        let handled = items.len();
        let mut running = JoinSet::new();
        for item in items {
            let worker = self.clone();
            running.spawn(async move { worker.deliver_item(item).await });
        }
        while running.join_next().await.is_some() {}
        self.send_notices().await;
        handled
    }

    pub(super) async fn read_blob(&self, hash: &str) -> Option<Vec<u8>> {
        let stream = self
            .cloud
            .files
            .blobs()
            .read(hash, 0, u64::MAX)
            .await
            .ok()?;
        let chunks: Vec<bytes::Bytes> = stream.try_collect().await.ok()?;
        Some(chunks.concat())
    }

    async fn signed(&self, raw: Vec<u8>) -> Vec<u8> {
        let Some(keys) = &self.config.sign_unsigned else {
            return raw;
        };
        if first_value(&raw, "dkim-signature").is_some() {
            return raw;
        }
        let domain = first_value(&raw, "from").and_then(|from| {
            from.rsplit_once('@')
                .map(|(_, d)| d.trim_end_matches('>').trim().to_ascii_lowercase())
        });
        let Some(domain) = domain else {
            return raw;
        };
        match dkim::sign(&self.cloud, keys, &domain, &raw).await {
            Signing::Signed(signed) => signed,
            Signing::NoKey | Signing::Failed(_) => raw,
        }
    }

    async fn deliver_item(&self, item: QueueItem) {
        let Some(raw) = self.read_blob(&item.blob).await else {
            tracing::warn!(
                queue_id = item.id,
                "the message of a queue item could not be read"
            );
            return;
        };
        let raw = self.signed(raw).await;
        let mut by_domain: BTreeMap<String, Vec<String>> = BTreeMap::new();
        for recipient in &item.recipients {
            match parse_address(&recipient.address) {
                Ok(parsed) => by_domain
                    .entry(parsed.domain)
                    .or_default()
                    .push(recipient.address.clone()),
                Err(_) => {
                    self.record(
                        item.id,
                        &recipient.address,
                        &Outcome::Permanent("the address is not valid".to_owned()),
                    )
                    .await;
                }
            }
        }
        for (domain, recipients) in by_domain {
            let results = self
                .deliver_domain(&item.envelope_from, &domain, &recipients, &raw)
                .await;
            for (address, outcome) in recipients.iter().zip(results) {
                self.record(item.id, address, &outcome).await;
            }
        }
    }

    async fn deliver_domain(
        &self,
        sender: &str,
        domain: &str,
        recipients: &[String],
        raw: &[u8],
    ) -> Vec<Outcome> {
        let targets = match route::targets(&self.config, domain).await {
            Ok(targets) => targets,
            Err(outcome) => return recipients.iter().map(|_| outcome.clone()).collect(),
        };
        let lane = self.lane(domain);
        let _domain_slot = lane.acquire().await;
        let _global_slot = self.global.acquire().await;
        let delivery = Delivery {
            sender,
            recipients,
            message: raw,
        };
        let mut last = Outcome::Temporary("no mail exchanger could be reached".to_owned());
        for Target { host, addresses } in targets {
            for address in addresses {
                match send::attempt(&self.config, &host, address, &delivery).await {
                    Ok(outcomes) => return outcomes,
                    Err(outcome) => last = outcome,
                }
            }
        }
        recipients.iter().map(|_| last.clone()).collect()
    }

    fn lane(&self, domain: &str) -> Arc<Semaphore> {
        let mut lanes = self.domains.lock().unwrap_or_else(PoisonError::into_inner);
        Arc::clone(
            lanes
                .entry(domain.to_owned())
                .or_insert_with(|| Arc::new(Semaphore::new(self.config.per_domain.max(1)))),
        )
    }

    async fn record(&self, queue_id: i64, address: &str, outcome: &Outcome) {
        let mail = &self.cloud.mail;
        let result = match outcome {
            Outcome::Delivered => mail.mark_delivered(queue_id, address).await,
            Outcome::Temporary(reason) => mail.mark_temp_failure(queue_id, address, reason).await,
            Outcome::Permanent(reason) => {
                mail.mark_permanent_failure(queue_id, address, reason).await
            }
        };
        if let Err(error) = result {
            tracing::warn!(%error, queue_id, "a delivery result could not be recorded");
        }
    }
}
