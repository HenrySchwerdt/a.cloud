use serde::{Deserialize, Serialize};
use ts_rs::{Config, ExportError, TS};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub enum HealthStatus {
    Ok,
    Warning,
    Error,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct HealthFact {
    pub key: String,
    pub value: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct HealthCheckView {
    pub id: String,
    pub status: HealthStatus,
    pub facts: Vec<HealthFact>,
}

pub fn export_health_types(config: &Config) -> Result<(), ExportError> {
    HealthStatus::export_all(config)?;
    HealthFact::export_all(config)?;
    HealthCheckView::export_all(config)?;
    Ok(())
}
