use acloud_api::FileList;
use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, views};

const LIMIT: i64 = 8;

#[laravel::query]
pub struct Suggest {
    #[default]
    q: String,
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Query(suggest): Query<Suggest>,
    cloud: Inject<Cloud>,
) -> Result<Json<FileList>> {
    let query = suggest.q.trim();
    let entries = if query.is_empty() {
        Vec::new()
    } else {
        views::file_entries(&cloud.files.search(account.user.id, query, LIMIT).await?)
    };

    Ok(Json(FileList {
        entries,
        next: None,
    }))
}
