use std::collections::BTreeMap;
use std::time::{Duration, Instant};

use acloud_api::{PluginActionResponse, PluginTestConnectionResponse};
use serde_json::{Value, json};

use crate::error::{PluginError, Result};

const TIMEOUT: Duration = Duration::from_secs(15);
const MAX_RESPONSE_BYTES: usize = 2 * 1024 * 1024;

#[derive(Clone, Debug)]
pub struct HttpSidecar {
    client: reqwest::Client,
    zone_workers: BTreeMap<String, String>,
}

impl HttpSidecar {
    pub fn new(zone_workers: BTreeMap<String, String>) -> Result<Self> {
        let client = reqwest::Client::builder()
            .timeout(TIMEOUT)
            .redirect(reqwest::redirect::Policy::none())
            .user_agent("a.cloud-plugins")
            .build()
            .map_err(|error| PluginError::Runtime(error.to_string()))?;
        Ok(Self {
            client,
            zone_workers,
        })
    }

    pub fn worker_for_zone(&self, zone: &str) -> Option<&str> {
        self.zone_workers.get(zone).map(String::as_str)
    }

    pub async fn invoke(
        &self,
        endpoint: &str,
        plugin_id: &str,
        action: &str,
        payload: &Value,
        zone: &str,
    ) -> Result<PluginActionResponse> {
        let url = format!("{}/action", endpoint.trim_end_matches('/'));
        let response = self
            .client
            .post(url)
            .header("x-acloud-plugin", plugin_id)
            .header("x-acloud-zone", zone)
            .json(&json!({ "action": action, "payload": payload }))
            .send()
            .await
            .map_err(|error| PluginError::Runtime(error.to_string()))?;
        let status = response.status();
        let bytes = response
            .bytes()
            .await
            .map_err(|error| PluginError::Runtime(error.to_string()))?;
        if bytes.len() > MAX_RESPONSE_BYTES {
            return Err(PluginError::Runtime(
                "sidecar response exceeded 2 MiB".to_owned(),
            ));
        }
        if !status.is_success() {
            return Err(PluginError::Runtime(format!(
                "sidecar returned HTTP {status}"
            )));
        }
        serde_json::from_slice(&bytes)
            .map_err(|error| PluginError::Runtime(format!("invalid sidecar JSON: {error}")))
    }

    pub async fn health(&self, endpoint: &str) -> PluginTestConnectionResponse {
        let started = Instant::now();
        let url = format!("{}/health", endpoint.trim_end_matches('/'));
        match self.client.get(url).send().await {
            Ok(resp) if resp.status().is_success() => PluginTestConnectionResponse {
                ok: true,
                latency_ms: u64::try_from(started.elapsed().as_millis()).unwrap_or(0),
                message: format!("HTTP {}", resp.status().as_u16()),
            },
            Ok(resp) => PluginTestConnectionResponse {
                ok: false,
                latency_ms: u64::try_from(started.elapsed().as_millis()).unwrap_or(0),
                message: format!("HTTP {}", resp.status().as_u16()),
            },
            Err(error) => PluginTestConnectionResponse {
                ok: false,
                latency_ms: u64::try_from(started.elapsed().as_millis()).unwrap_or(0),
                message: error.to_string(),
            },
        }
    }
}
