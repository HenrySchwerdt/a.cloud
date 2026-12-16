use acloud_core::Cloud;
use acloud_office::OfficeKind;
use laravel::prelude::*;

use crate::http::Result;
use crate::services::Office;
use crate::support::Account;
use crate::support::office as shared;
use crate::support::office_new::{create_file, default_name, with_extension};

#[derive(Clone, Copy, Debug, serde::Deserialize, serde::Serialize, Enum)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Document,
    Spreadsheet,
    Presentation,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct NewOffice {
    #[validate(required.message("required"), min_value(1).message("min_value::min"))]
    parent_id: i64,
    kind: Kind,
    #[validate(max_length(255).message("max_length::max"))]
    name: Option<String>,
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    office: Inject<Office>,
    Valid(input): Valid<NewOffice>,
) -> Result<Redirect> {
    let kind = match input.kind {
        Kind::Document => OfficeKind::Document,
        Kind::Spreadsheet => OfficeKind::Spreadsheet,
        Kind::Presentation => OfficeKind::Presentation,
    };
    if !shared::ENABLED.contains(&kind) {
        return Err(crate::http::Failure::invalid("kind", "unsupported_kind"));
    }
    let bytes = office
        .blank_bytes(account.user.id, kind)
        .await
        .map_err(|error| shared::failure(&error))?;
    let requested = input.name.filter(|name| !name.trim().is_empty());
    let name = with_extension(
        requested.as_deref().unwrap_or_else(|| default_name(kind)),
        kind,
    );
    let entry = create_file(&cloud, account.user.id, input.parent_id, &name, bytes).await?;

    Ok(Redirect::to(format!("/office/{}", entry.node.id)))
}
