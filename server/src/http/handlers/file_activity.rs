use acloud_api::FileActivity;
use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::Account;

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<FileActivity>>> {
    let events = cloud.files.activity(account.user.id, id).await?;

    Ok(Json(
        events
            .into_iter()
            .map(|event| FileActivity {
                id: event.id,
                actor: event.actor,
                kind: event.kind,
                detail: event.detail,
                created_at: event.created_at,
            })
            .collect(),
    ))
}
