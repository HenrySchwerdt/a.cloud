use laravel::http::client::reqwest;
use serde_json::{Value, json};

use crate::ai::providers::{LlmMessage, LlmReply, LlmToolCall, ToolSpec};

pub async fn call_anthropic(
    client: &reqwest::Client,
    base: &str,
    key: Option<&str>,
    model: &str,
    system: &str,
    messages: &[LlmMessage],
    tools: &[ToolSpec],
) -> Result<LlmReply, String> {
    let token = key.ok_or_else(|| "Anthropic API key is missing".to_owned())?;
    let wire: Vec<Value> = messages.iter().map(anthropic_message).collect();
    let specs: Vec<Value> = tools
        .iter()
        .map(|t| {
            json!({
                "name": t.name,
                "description": t.description,
                "input_schema": t.parameters,
            })
        })
        .collect();
    let body = json!({
        "model": model,
        "max_tokens": 2048,
        "system": system,
        "messages": wire,
        "tools": specs,
    });
    let res = client
        .post(format!("{base}/v1/messages"))
        .header("x-api-key", token)
        .header("anthropic-version", "2023-06-01")
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let detail = res.text().await.unwrap_or_default();
        return Err(format!("Anthropic error {status}: {detail}"));
    }
    let parsed: Value = res.json().await.map_err(|e| e.to_string())?;
    parse_anthropic_reply(&parsed)
}

fn anthropic_message(msg: &LlmMessage) -> Value {
    if msg.role == "tool" {
        return json!({
            "role": "user",
            "content": [{
                "type": "tool_result",
                "tool_use_id": msg.tool_call_id.as_deref().unwrap_or("call_0"),
                "content": msg.content,
            }]
        });
    }
    if !msg.tool_calls.is_empty() {
        let mut blocks = Vec::new();
        if !msg.content.is_empty() {
            blocks.push(json!({"type": "text", "text": msg.content}));
        }
        for tc in &msg.tool_calls {
            blocks.push(json!({
                "type": "tool_use",
                "id": tc.id,
                "name": tc.name,
                "input": tc.arguments,
            }));
        }
        return json!({"role": "assistant", "content": blocks});
    }
    json!({"role": msg.role, "content": msg.content})
}

fn parse_anthropic_reply(parsed: &Value) -> Result<LlmReply, String> {
    let mut text = String::new();
    let mut tool_calls = Vec::new();
    if let Some(blocks) = parsed["content"].as_array() {
        for block in blocks {
            match block["type"].as_str() {
                Some("text") => {
                    if let Some(t) = block["text"].as_str() {
                        if !text.is_empty() {
                            text.push('\n');
                        }
                        text.push_str(t);
                    }
                }
                Some("tool_use") => {
                    if let (Some(id), Some(name)) = (block["id"].as_str(), block["name"].as_str()) {
                        tool_calls.push(LlmToolCall {
                            id: id.to_owned(),
                            name: name.to_owned(),
                            arguments: block["input"].clone(),
                        });
                    }
                }
                _ => {}
            }
        }
    }
    Ok(LlmReply { text, tool_calls })
}

pub async fn call_gemini(
    client: &reqwest::Client,
    base: &str,
    key: Option<&str>,
    model: &str,
    system: &str,
    messages: &[LlmMessage],
    tools: &[ToolSpec],
) -> Result<LlmReply, String> {
    let token = key.ok_or_else(|| "Gemini API key is missing".to_owned())?;
    let contents: Vec<Value> = messages.iter().map(gemini_content).collect();
    let declarations: Vec<Value> = tools
        .iter()
        .map(|t| {
            json!({
                "name": t.name,
                "description": t.description,
                "parameters": t.parameters,
            })
        })
        .collect();
    let body = json!({
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "tools": [{"functionDeclarations": declarations}],
    });
    let res = client
        .post(format!("{base}/v1beta/models/{model}:generateContent"))
        .header("x-goog-api-key", token)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        let status = res.status();
        let detail = res.text().await.unwrap_or_default();
        return Err(format!("Gemini error {status}: {detail}"));
    }
    let parsed: Value = res.json().await.map_err(|e| e.to_string())?;
    parse_gemini_reply(&parsed)
}

fn gemini_content(msg: &LlmMessage) -> Value {
    if msg.role == "tool" {
        return json!({
            "role": "user",
            "parts": [{
                "functionResponse": {
                    "name": msg.tool_name.as_deref().unwrap_or("tool"),
                    "response": {"result": msg.content},
                }
            }]
        });
    }
    let role = if msg.role == "assistant" {
        "model"
    } else {
        "user"
    };
    let mut parts = Vec::new();
    if !msg.content.is_empty() {
        parts.push(json!({"text": msg.content}));
    }
    for tc in &msg.tool_calls {
        parts.push(json!({"functionCall": {"name": tc.name, "args": tc.arguments}}));
    }
    json!({"role": role, "parts": parts})
}

fn parse_gemini_reply(parsed: &Value) -> Result<LlmReply, String> {
    let mut text = String::new();
    let mut tool_calls = Vec::new();
    if let Some(parts) = parsed["candidates"][0]["content"]["parts"].as_array() {
        for (idx, part) in parts.iter().enumerate() {
            if let Some(t) = part["text"].as_str() {
                if !text.is_empty() {
                    text.push('\n');
                }
                text.push_str(t);
            }
            if let Some(call) = part.get("functionCall")
                && let Some(name) = call["name"].as_str()
            {
                tool_calls.push(LlmToolCall {
                    id: format!("gemini_{idx}"),
                    name: name.to_owned(),
                    arguments: call["args"].clone(),
                });
            }
        }
    }
    Ok(LlmReply { text, tool_calls })
}
