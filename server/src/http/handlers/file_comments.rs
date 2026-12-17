use acloud_api::FileComment;
use acloud_core::Cloud;
use acloud_core::files::Comment;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::Account;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct NewComment {
    #[validate(required.message("required"), max_length(4000).message("max_length::max"))]
    body: String,
}

fn view(comment: Comment, me: &Account, owner: i64) -> FileComment {
    let can_delete = comment.author_id == Some(me.user.id) || owner == me.user.id;
    FileComment {
        id: comment.id,
        author_id: comment.author_id,
        author: comment.author,
        body: comment.body,
        created_at: comment.created_at,
        can_delete,
    }
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<FileComment>>> {
    let owner = cloud.files.find(account.user.id, id).await?.node.owner_id;
    let comments = cloud.files.comments(account.user.id, id).await?;

    Ok(Json(
        comments
            .into_iter()
            .map(|comment| view(comment, &account, owner))
            .collect(),
    ))
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<NewComment>,
) -> Result<Json<FileComment>> {
    let owner = cloud.files.find(account.user.id, id).await?.node.owner_id;
    let comment = cloud
        .files
        .add_comment(account.user.id, id, &input.body)
        .await?;

    Ok(Json(view(comment, &account, owner)))
}

pub async fn destroy(
    Authenticated(account): Authenticated<Account>,
    Params((id, comment)): Params<(i64, i64)>,
    cloud: Inject<Cloud>,
) -> Result<Json<()>> {
    cloud
        .files
        .delete_comment(account.user.id, id, comment)
        .await?;

    Ok(Json(()))
}
