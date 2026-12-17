use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

use acloud_core::chat::PushJob;
use futures_util::StreamExt;
use serde_json::{Value, json};

use crate::state::Matrix;

const BATCH: i64 = 50;
const PARALLEL: usize = 8;
const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);
const IDLE: Duration = Duration::from_secs(2);
const MAX_ANSWER: usize = 64 * 1024;
const MAX_ATTEMPTS: i32 = 5;
const BACKOFF: [i64; 5] = [60, 300, 1800, 7200, 21_600];

enum Outcome {
    Sent(Vec<String>),
    Retry,
    Drop,
}

fn is_public(address: IpAddr) -> bool {
    match address {
        IpAddr::V4(v4) => {
            let [a, b, ..] = v4.octets();
            !(v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_unspecified()
                || v4.is_broadcast()
                || v4.is_multicast()
                || (a == 100 && (64..128).contains(&b))
                || a == 0)
        }
        IpAddr::V6(v6) => {
            let first = v6.segments()[0];
            !(v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                || (first & 0xfe00) == 0xfc00
                || (first & 0xffc0) == 0xfe80
                || v6
                    .to_ipv4_mapped()
                    .is_some_and(|mapped| !is_public(IpAddr::V4(mapped))))
        }
    }
}

async fn target(url: &reqwest::Url, allow_local: bool) -> Option<SocketAddr> {
    let host = url.host_str()?;
    let port = url.port_or_known_default()?;
    if !allow_local && url.scheme() != "https" {
        return None;
    }
    let found = tokio::net::lookup_host((host, port))
        .await
        .ok()?
        .collect::<Vec<_>>();
    if !allow_local && found.iter().any(|address| !is_public(address.ip())) {
        return None;
    }
    found.into_iter().next()
}

fn payload(job: &PushJob, unread: i64) -> Value {
    let mut data = job.pusher_data.clone();
    if let Some(object) = data.as_object_mut() {
        object.remove("url");
    }
    json!({
        "notification": {
            "event_id": job.event_id,
            "room_id": job.room_id,
            "counts": { "unread": unread },
            "prio": "high",
            "devices": [{
                "app_id": job.app_id,
                "pushkey": job.pushkey,
                "pushkey_ts": job.pushkey_ts,
                "data": data,
            }],
        }
    })
}

async fn rejected(mut response: reqwest::Response) -> Vec<String> {
    let mut body = Vec::new();
    while let Ok(Some(chunk)) = response.chunk().await {
        body.extend_from_slice(&chunk);
        if body.len() > MAX_ANSWER {
            return Vec::new();
        }
    }
    serde_json::from_slice::<Value>(&body)
        .ok()
        .and_then(|answer| answer.get("rejected").cloned())
        .and_then(|list| serde_json::from_value(list).ok())
        .unwrap_or_default()
}

impl Matrix {
    async fn send_push(&self, job: &PushJob) -> Outcome {
        let allow_local = self.config.push_allow_local;
        let Ok(url) = reqwest::Url::parse(&job.url) else {
            return Outcome::Drop;
        };
        let Some(address) = target(&url, allow_local).await else {
            return Outcome::Drop;
        };
        let unread = self
            .cloud
            .chat
            .unread_in_room(job.user_id, &job.room_id)
            .await
            .map_or(1, |count| count.notification_count);
        let client = reqwest::Client::builder()
            .timeout(REQUEST_TIMEOUT)
            .redirect(reqwest::redirect::Policy::none())
            .resolve(url.host_str().unwrap_or_default(), address)
            .build();
        let Ok(client) = client else {
            return Outcome::Retry;
        };
        match client.post(url).json(&payload(job, unread)).send().await {
            Ok(response) if response.status().is_success() => {
                Outcome::Sent(rejected(response).await)
            }
            Ok(response)
                if response.status().as_u16() == 429 || response.status().is_server_error() =>
            {
                Outcome::Retry
            }
            Ok(_) => Outcome::Drop,
            Err(_) => Outcome::Retry,
        }
    }

    async fn settle(&self, job: &PushJob) {
        let chat = &self.cloud.chat;
        let result = match self.send_push(job).await {
            Outcome::Sent(refused) => {
                if refused.contains(&job.pushkey) {
                    chat.reject_pusher(job.user_id, &job.app_id, &job.pushkey)
                        .await
                } else {
                    chat.finish_push_job(job.id).await
                }
            }
            Outcome::Drop => chat.finish_push_job(job.id).await,
            Outcome::Retry => {
                let step = usize::try_from(job.attempts)
                    .unwrap_or(0)
                    .min(BACKOFF.len() - 1);
                chat.retry_push_job(job.id, BACKOFF[step], MAX_ATTEMPTS)
                    .await
            }
        };
        if let Err(error) = result {
            tracing::error!(%error, "a push job could not be settled");
        }
    }

    pub async fn deliver_pushes(&self) -> usize {
        let jobs = match self.cloud.chat.claim_push_jobs(BATCH).await {
            Ok(jobs) => jobs,
            Err(error) => {
                tracing::error!(%error, "push jobs could not be claimed");
                return 0;
            }
        };
        let count = jobs.len();
        futures_util::stream::iter(jobs.iter())
            .for_each_concurrent(PARALLEL, |job| self.settle(job))
            .await;
        count
    }

    pub fn start_push_gateway(&self) {
        let matrix = self.clone();
        tokio::spawn(async move {
            loop {
                if matrix.deliver_pushes().await == 0 {
                    tokio::time::sleep(IDLE).await;
                }
            }
        });
    }
}
