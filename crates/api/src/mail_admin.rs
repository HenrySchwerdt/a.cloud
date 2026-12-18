use serde::{Deserialize, Serialize};
use ts_rs::{Config, ExportError, TS};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct MailAddressView {
    #[ts(type = "number")]
    pub id: i64,
    pub address: String,
    pub local_part: String,
    pub domain: String,
    #[ts(type = "number")]
    pub user_id: i64,
    pub user_name: String,
    pub kind: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct CreateMailAddressRequest {
    #[ts(type = "number")]
    pub domain_id: i64,
    pub local_part: String,
    #[ts(type = "number")]
    pub user_id: i64,
    pub kind: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct MailRelayView {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub has_password: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct SaveMailRelayRequest {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct TestMailRelayRequest {
    pub to: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export_to = "api.ts")]
#[serde(rename_all = "camelCase")]
pub struct MailRelayTestView {
    pub ok: bool,
    pub message: String,
    pub queued: bool,
}

pub fn export_mail_admin_types(config: &Config) -> Result<(), ExportError> {
    MailAddressView::export_all(config)?;
    CreateMailAddressRequest::export_all(config)?;
    MailRelayView::export_all(config)?;
    SaveMailRelayRequest::export_all(config)?;
    TestMailRelayRequest::export_all(config)?;
    MailRelayTestView::export_all(config)?;
    Ok(())
}
