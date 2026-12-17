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

pub fn export_mail_admin_types(config: &Config) -> Result<(), ExportError> {
    MailAddressView::export_all(config)?;
    CreateMailAddressRequest::export_all(config)?;
    Ok(())
}
