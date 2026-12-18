use std::time::Duration;

use acloud_api::{AiProviderKind, AiTestResult};
use laravel::http::client::reqwest;
use serde_json::{Value, json};

use crate::ai::providers_probe;
use crate::ai::providers_vendor::{call_anthropic, call_gemini};
use crate::ai::settings::{StoredAiSettings, default_endpoint};

const TIMEOUT: Duration = Duration::from_secs(90);

#[derive(Clone, Debug)]
pub struct ToolSpec {
    pub name: &'static str,
    pub app: &'static str,
    pub write: bool,
    pub description: &'static str,
    pub parameters: Value,
}

#[derive(Clone, Debug)]
pub struct LlmMessage {
    pub role: String,
    pub content: String,
    pub tool_call_id: Option<String>,
    pub tool_name: Option<String>,
    pub tool_calls: Vec<LlmToolCall>,
    pub images_b64: Vec<String>,
}

#[derive(Clone, Debug)]
pub struct LlmToolCall {
    pub id: String,
    pub name: String,
    pub arguments: Value,
}

#[derive(Clone, Debug)]
pub struct LlmReply {
    pub text: String,
    pub tool_calls: Vec<LlmToolCall>,
}

pub(crate) fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(TIMEOUT)
        .build()
        .map_err(|error| error.to_string())
}

pub(crate) fn base_url(settings: &StoredAiSettings) -> String {
    let raw = settings.endpoint.trim().trim_end_matches('/');
    if raw.is_empty() {
        default_endpoint(settings.provider).to_owned()
    } else {
        raw.to_owned()
    }
}

pub async fn complete(
    settings: &StoredAiSettings,
    system: &str,
    messages: &[LlmMessage],
    tools: &[ToolSpec],
) -> Result<LlmReply, String> {
    let client = http_client()?;
    let base = base_url(settings);
    let key = settings.api_key();
    match settings.provider {
        AiProviderKind::Ollama | AiProviderKind::OllamaCloud => {
            call_ollama(
                &client,
                &base,
                key.as_deref(),
                &settings.model,
                system,
                messages,
                tools,
            )
            .await
        }
        AiProviderKind::OpenAi => {
            call_openai(
                &client,
                &base,
                key.as_deref(),
                &settings.model,
                system,
                messages,
                tools,
            )
            .await
        }
        AiProviderKind::Anthropic => {
            call_anthropic(
                &client,
                &base,
                key.as_deref(),
                &settings.model,
                system,
                messages,
                tools,
            )
            .await
        }
        AiProviderKind::Gemini => {
            call_gemini(
                &client,
                &base,
                key.as_deref(),
                &settings.model,
                system,
                messages,
                tools,
            )
            .await
        }
    }
}

pub async fn test_connection(settings: &StoredAiSettings) -> AiTestResult {
    providers_probe::test_connection(settings).await
}

fn openai_tools(tools: &[ToolSpec]) -> Vec<Value> {
    tools
        .iter()
        .map(|t| {
            json!({
                "type": "function",
                "function": {
                    "name": t.name,
                    "description": t.description,
                    "parameters": t.parameters,
                }
            })
        })
        .collect()
}

async fn call_ollama(
    client: &reqwest::Client,
    base: &str,
    key: Option<&str>,
    model: &str,
    system: &str,
    messages: &[LlmMessage],
    tools: &[ToolSpec],
) -> Result<LlmReply, String> {
    let mut wire = vec![json!({"role": "system", "content": system})];
    for msg in messages {
        let mut entry = json!({"role": msg.role, "content": msg.content});
        if !msg.images_b64.is_empty() {
            entry["images"] = json!(msg.images_b64);
        }
        if !msg.tool_calls.is_empty() {
            entry["tool_calls"] = json!(
                msg.tool_calls
                    .iter()
                    .map(|tc| json!({
                        "function": {"name": tc.name, "arguments": tc.arguments}
                    }))
                    .collect::<Vec<_>>()
            );
        }
        wire.push(entry);
    }
    let body = json!({
        "model": model,
        "messages": wire,
        "tools": openai_tools(tools),
        "stream": false,
    });
    let mut req = client.post(format!("{base}/api/chat")).json(&body);
    if let Some(token) = key {
        req = req.bearer_auth(token);
    }
    let res = req.send().await.map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let detail = res.text().await.unwrap_or_default();
        return Err(format!("Ollama error {status}: {detail}"));
    }
    let parsed: Value = res.json().await.map_err(|e| e.to_string())?;
    let msg = &parsed["message"];
    let text = msg["content"].as_str().unwrap_or_default().to_owned();
    let tool_calls = parse_calls(&msg["tool_calls"]);
    Ok(LlmReply { text, tool_calls })
}

fn parse_calls(value: &Value) -> Vec<LlmToolCall> {
    value
        .as_array()
        .map(|arr| {
            arr.iter()
                .enumerate()
                .filter_map(|(idx, item)| {
                    let func = &item["function"];
                    let name = func["name"].as_str()?.to_owned();
                    let arguments = match &func["arguments"] {
                        Value::String(s) => serde_json::from_str(s).unwrap_or(json!({})),
                        other => other.clone(),
                    };
                    Some(LlmToolCall {
                        id: item["id"]
                            .as_str()
                            .map_or_else(|| format!("call_{idx}"), str::to_owned),
                        name,
                        arguments,
                    })
                })
                .collect()
        })
        .unwrap_or_default()
}

async fn call_openai(
    client: &reqwest::Client,
    base: &str,
    key: Option<&str>,
    model: &str,
    system: &str,
    messages: &[LlmMessage],
    tools: &[ToolSpec],
) -> Result<LlmReply, String> {
    let mut wire = vec![json!({"role": "system", "content": system})];
    for msg in messages {
        if msg.role == "tool" {
            wire.push(json!({
                "role": "tool",
                "tool_call_id": msg.tool_call_id.as_deref().unwrap_or("call_0"),
                "content": msg.content,
            }));
        } else if !msg.tool_calls.is_empty() {
            let calls: Vec<Value> = msg
                .tool_calls
                .iter()
                .map(|tc| {
                    json!({
                        "id": tc.id,
                        "type": "function",
                        "function": {"name": tc.name, "arguments": tc.arguments.to_string()},
                    })
                })
                .collect();
            wire.push(json!({"role": "assistant", "content": msg.content, "tool_calls": calls}));
        } else {
            wire.push(json!({"role": msg.role, "content": msg.content}));
        }
    }
    let body = json!({"model": model, "messages": wire, "tools": openai_tools(tools)});
    let mut req = client.post(format!("{base}/chat/completions")).json(&body);
    if let Some(token) = key {
        req = req.bearer_auth(token);
    }
    let res = req.send().await.map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let detail = res.text().await.unwrap_or_default();
        return Err(format!("OpenAI error {status}: {detail}"));
    }
    let parsed: Value = res.json().await.map_err(|e| e.to_string())?;
    let msg = &parsed["choices"][0]["message"];
    let text = msg["content"].as_str().unwrap_or_default().to_owned();
    let tool_calls = parse_calls(&msg["tool_calls"]);
    Ok(LlmReply { text, tool_calls })
}
