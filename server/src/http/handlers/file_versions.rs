use acloud_api::FileVersion;
use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::Account;

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<FileVersion>>> {
    let versions = cloud.files.versions(account.user.id, id).await?;
    let versions = versions
        .into_iter()
        .map(|version| FileVersion {
            id: version.id,
            size: version.size,
            modified_at: version.mtime,
        })
        .collect();

    Ok(Json(versions))
}
