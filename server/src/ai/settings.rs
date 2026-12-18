use acloud_api::{AiConfirmationPolicy, AiProviderKind, AiPublicStatus, AiSettingsView};
use acloud_core::Cloud;
use serde::{Deserialize, Serialize};

use crate::identity::vault;

pub const SETTINGS_KEY: &str = "ai.settings";

pub const AI_APPS: &[&str] = &[
    "files", "office", "mail", "calendar", "chat", "wiki", "projects", "contacts",
];

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredAiSettings {
    pub enabled: bool,
    pub provider: AiProviderKind,
    pub endpoint: String,
    pub model: String,
    pub sealed_api_key: Option<String>,
    pub confirmation: AiConfirmationPolicy,
    pub disabled_apps: Vec<String>,
    pub allow_external_mcp: bool,
    pub max_steps: u32,
}

impl Default for StoredAiSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            provider: AiProviderKind::Ollama,
            endpoint: default_endpoint(AiProviderKind::Ollama).to_owned(),
            model: "qwen2.5:14b".to_owned(),
            sealed_api_key: None,
            confirmation: AiConfirmationPolicy::WriteOnly,
            disabled_apps: Vec::new(),
            allow_external_mcp: true,
            max_steps: 6,
        }
    }
}

pub fn default_endpoint(provider: AiProviderKind) -> &'static str {
    match provider {
        AiProviderKind::Ollama => "http://127.0.0.1:11434",
        AiProviderKind::OllamaCloud => "https://ollama.com",
        AiProviderKind::OpenAi => "https://api.openai.com/v1",
        AiProviderKind::Anthropic => "https://api.anthropic.com",
        AiProviderKind::Gemini => "https://generativelanguage.googleapis.com",
    }
}

impl StoredAiSettings {
    pub fn view(&self) -> AiSettingsView {
        AiSettingsView {
            enabled: self.enabled,
            provider: self.provider,
            endpoint: self.endpoint.clone(),
            model: self.model.clone(),
            has_api_key: self
                .sealed_api_key
                .as_deref()
                .is_some_and(|s| !s.is_empty()),
            confirmation: self.confirmation,
            disabled_apps: self.disabled_apps.clone(),
            allow_external_mcp: self.allow_external_mcp,
            max_steps: self.max_steps,
        }
    }

    pub fn public_status(&self) -> AiPublicStatus {
        AiPublicStatus {
            enabled: self.enabled,
            provider: self.provider,
            model: self.model.clone(),
            confirmation: self.confirmation,
            disabled_apps: self.disabled_apps.clone(),
        }
    }

    pub fn api_key(&self) -> Option<String> {
        self.sealed_api_key
            .as_deref()
            .filter(|s| !s.is_empty())
            .and_then(|sealed| vault::open(sealed).ok())
            .filter(|plain| !plain.is_empty())
    }

    pub fn is_app_allowed(&self, app: &str) -> bool {
        !self.disabled_apps.iter().any(|item| item == app)
    }
}

pub async fn load(cloud: &Cloud) -> StoredAiSettings {
    match cloud.settings.get(SETTINGS_KEY).await {
        Ok(Some(raw)) => serde_json::from_str(&raw).unwrap_or_default(),
        _ => StoredAiSettings::default(),
    }
}

pub async fn save(cloud: &Cloud, settings: &StoredAiSettings) -> laravel::Result<()> {
    let json =
        serde_json::to_string(settings).map_err(|error| laravel::Error::msg(error.to_string()))?;
    cloud
        .settings
        .set(SETTINGS_KEY, &json)
        .await
        .map_err(|error| laravel::Error::msg(error.to_string()))?;
    Ok(())
}

pub fn seal_key(plain: &str) -> laravel::Result<String> {
    vault::seal(plain)
}
