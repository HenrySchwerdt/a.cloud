use acloud_api::{AiProviderKind, AiTestResult};
use laravel::http::client::reqwest;
use serde_json::Value;

use crate::ai::providers::{base_url, http_client};
use crate::ai::settings::StoredAiSettings;

pub async fn test_connection(settings: &StoredAiSettings) -> AiTestResult {
    let Ok(client) = http_client() else {
        return AiTestResult {
            ok: false,
            message: "HTTP client could not be initialized".to_owned(),
            models: Vec::new(),
        };
    };
    let base = base_url(settings);
    let key = settings.api_key();
    match settings.provider {
        AiProviderKind::Ollama | AiProviderKind::OllamaCloud => {
            probe_ollama(&client, &base, key.as_deref()).await
        }
        AiProviderKind::OpenAi => probe_openai(&client, &base, key.as_deref()).await,
        AiProviderKind::Anthropic => probe_anthropic(&client, &base, key.as_deref()).await,
        AiProviderKind::Gemini => probe_gemini(&client, &base, key.as_deref()).await,
    }
}

async fn probe_ollama(client: &reqwest::Client, base: &str, key: Option<&str>) -> AiTestResult {
    let mut req = client.get(format!("{base}/api/tags"));
    if let Some(token) = key {
        req = req.bearer_auth(token);
    }
    match req.send().await {
        Ok(res) if res.status().is_success() => {
            let body: Value = res.json().await.unwrap_or(Value::Null);
            let models = body["models"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["name"].as_str().map(str::to_owned))
                        .take(50)
                        .collect()
                })
                .unwrap_or_default();
            AiTestResult {
                ok: true,
                message: "Connected to Ollama".to_owned(),
                models,
            }
        }
        Ok(res) => AiTestResult {
            ok: false,
            message: format!("Provider returned HTTP {}", res.status()),
            models: Vec::new(),
        },
        Err(error) => AiTestResult {
            ok: false,
            message: error.to_string(),
            models: Vec::new(),
        },
    }
}

async fn probe_openai(client: &reqwest::Client, base: &str, key: Option<&str>) -> AiTestResult {
    let mut req = client.get(format!("{base}/models"));
    if let Some(token) = key {
        req = req.bearer_auth(token);
    }
    match req.send().await {
        Ok(res) if res.status().is_success() => {
            let body: Value = res.json().await.unwrap_or(Value::Null);
            let models = body["data"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["id"].as_str().map(str::to_owned))
                        .take(50)
                        .collect()
                })
                .unwrap_or_default();
            AiTestResult {
                ok: true,
                message: "Connected to OpenAI-compatible API".to_owned(),
                models,
            }
        }
        Ok(res) => AiTestResult {
            ok: false,
            message: format!("Provider returned HTTP {}", res.status()),
            models: Vec::new(),
        },
        Err(error) => AiTestResult {
            ok: false,
            message: error.to_string(),
            models: Vec::new(),
        },
    }
}

async fn probe_anthropic(client: &reqwest::Client, base: &str, key: Option<&str>) -> AiTestResult {
    let Some(token) = key else {
        return AiTestResult {
            ok: false,
            message: "API key is required for Anthropic".to_owned(),
            models: Vec::new(),
        };
    };
    let res = client
        .get(format!("{base}/v1/models"))
        .header("x-api-key", token)
        .header("anthropic-version", "2023-06-01")
        .send()
        .await;
    match res {
        Ok(r) if r.status().is_success() => {
            let body: Value = r.json().await.unwrap_or(Value::Null);
            let models = body["data"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["id"].as_str().map(str::to_owned))
                        .take(40)
                        .collect()
                })
                .unwrap_or_default();
            AiTestResult {
                ok: true,
                message: "Connected to Anthropic".to_owned(),
                models,
            }
        }
        Ok(r) => AiTestResult {
            ok: false,
            message: format!("Anthropic returned HTTP {}", r.status()),
            models: Vec::new(),
        },
        Err(error) => AiTestResult {
            ok: false,
            message: error.to_string(),
            models: Vec::new(),
        },
    }
}

async fn probe_gemini(client: &reqwest::Client, base: &str, key: Option<&str>) -> AiTestResult {
    let Some(token) = key else {
        return AiTestResult {
            ok: false,
            message: "API key is required for Gemini".to_owned(),
            models: Vec::new(),
        };
    };
    let res = client
        .get(format!("{base}/v1beta/models"))
        .header("x-goog-api-key", token)
        .send()
        .await;
    match res {
        Ok(r) if r.status().is_success() => {
            let body: Value = r.json().await.unwrap_or(Value::Null);
            let models = body["models"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["name"].as_str())
                        .map(|n| n.trim_start_matches("models/").to_owned())
                        .take(40)
                        .collect()
                })
                .unwrap_or_default();
            AiTestResult {
                ok: true,
                message: "Connected to Gemini".to_owned(),
                models,
            }
        }
        Ok(r) => AiTestResult {
            ok: false,
            message: format!("Gemini returned HTTP {}", r.status()),
            models: Vec::new(),
        },
        Err(error) => AiTestResult {
            ok: false,
            message: error.to_string(),
            models: Vec::new(),
        },
    }
}
