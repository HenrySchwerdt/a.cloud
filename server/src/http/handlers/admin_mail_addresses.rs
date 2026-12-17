use acloud_api::MailAddressView;
use acloud_core::mail::{AddressKind, MailAddress};
use acloud_core::{Cloud, Error};
use laravel::prelude::*;

use crate::http::{Failure, Result};

pub async fn views(cloud: &Cloud, found: &[MailAddress]) -> Result<Vec<MailAddressView>> {
    let mut named: Vec<(i64, String)> = Vec::new();
    let mut out = Vec::with_capacity(found.len());
    for address in found {
        let name = match named.iter().find(|(id, _)| *id == address.user_id) {
            Some((_, name)) => name.clone(),
            None => {
                let user = cloud.users.find(address.user_id).await?;
                named.push((user.id, user.display_name.clone()));
                user.display_name
            }
        };
        out.push(MailAddressView {
            id: address.id,
            address: format!("{}@{}", address.local_part, address.domain),
            local_part: address.local_part.clone(),
            domain: address.domain.clone(),
            user_id: address.user_id,
            user_name: name,
            kind: address.kind.clone(),
        });
    }
    Ok(out)
}

#[laravel::query]
pub struct Owner {
    user: Option<i64>,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct NewAddress {
    domain_id: i64,
    #[validate(required, max_length(64))]
    local_part: String,
    user_id: i64,
    #[validate(required, one_of("primary", "alias"))]
    kind: String,
}

pub async fn index(
    Query(owner): Query<Owner>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<MailAddressView>>> {
    let found = cloud.mail.addresses(owner.user).await?;

    Ok(Json(views(&cloud, &found).await?))
}

pub async fn store(cloud: Inject<Cloud>, Valid(input): Valid<NewAddress>) -> Result<Response> {
    cloud.users.find(input.user_id).await?;
    let kind = if input.kind == "primary" {
        AddressKind::Primary
    } else {
        AddressKind::Alias
    };
    let created = cloud
        .mail
        .add_address(
            input.domain_id,
            input.local_part.trim(),
            input.user_id,
            kind,
        )
        .await
        .map_err(|error| match error {
            Error::AlreadyExists(_) => Failure::invalid("localPart", "already_exists"),
            other => Failure::on_field(other, "localPart"),
        })?;
    let view = views(&cloud, &[created]).await?.remove(0);

    Ok((StatusCode::CREATED, Json(view)).into_response())
}

pub async fn destroy(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<StatusCode> {
    cloud.mail.remove_address(id).await?;

    Ok(StatusCode::NO_CONTENT)
}
