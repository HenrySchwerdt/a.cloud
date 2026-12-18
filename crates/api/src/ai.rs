use serde::{Deserialize, Serialize};
use ts_rs::{Config, ExportError, TS};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "snake_case")]
pub enum AiProviderKind {
    Ollama,
    OllamaCloud,
    OpenAi,
    Anthropic,
    Gemini,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "snake_case")]
pub enum AiConfirmationPolicy {
    WriteOnly,
    Always,
    Never,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiSettingsView {
    pub enabled: bool,
    pub provider: AiProviderKind,
    pub endpoint: String,
    pub model: String,
    pub has_api_key: bool,
    pub confirmation: AiConfirmationPolicy,
    pub disabled_apps: Vec<String>,
    pub allow_external_mcp: bool,
    pub max_steps: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiPublicStatus {
    pub enabled: bool,
    pub provider: AiProviderKind,
    pub model: String,
    pub confirmation: AiConfirmationPolicy,
    pub disabled_apps: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiContext {
    pub app: String,
    pub path: String,
    pub title: Option<String>,
    #[ts(type = "number | null")]
    pub file_id: Option<i64>,
    pub file_kind: Option<String>,
    pub room_id: Option<String>,
    #[ts(type = "number | null")]
    pub thread_id: Option<i64>,
    #[ts(type = "number | null")]
    pub page_id: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiHistoryItem {
    pub role: String,
    pub content: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiChatRequest {
    pub messages: Vec<AiHistoryItem>,
    pub context: AiContext,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiToolTrace {
    pub id: String,
    pub tool: String,
    pub app: String,
    pub summary: String,
    pub ok: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiPendingAction {
    pub token: String,
    pub tool: String,
    pub app: String,
    pub title: String,
    pub summary: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiImageAttachment {
    pub label: String,
    pub data_url: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiChatResponse {
    pub reply: String,
    pub tool_calls: Vec<AiToolTrace>,
    pub pending_actions: Vec<AiPendingAction>,
    pub images: Vec<AiImageAttachment>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiConfirmRequest {
    pub token: String,
    pub approve: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiConfirmResponse {
    pub ok: bool,
    pub tool: String,
    pub summary: String,
    pub images: Vec<AiImageAttachment>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct AiTestResult {
    pub ok: bool,
    pub message: String,
    pub models: Vec<String>,
}

pub fn export_ai_types(config: &Config) -> Result<(), ExportError> {
    AiProviderKind::export_all(config)?;
    AiConfirmationPolicy::export_all(config)?;
    AiSettingsView::export_all(config)?;
    AiPublicStatus::export_all(config)?;
    AiContext::export_all(config)?;
    AiHistoryItem::export_all(config)?;
    AiChatRequest::export_all(config)?;
    AiToolTrace::export_all(config)?;
    AiPendingAction::export_all(config)?;
    AiImageAttachment::export_all(config)?;
    AiChatResponse::export_all(config)?;
    AiConfirmRequest::export_all(config)?;
    AiConfirmResponse::export_all(config)?;
    AiTestResult::export_all(config)?;
    Ok(())
}
