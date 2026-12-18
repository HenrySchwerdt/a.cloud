use acloud_api::FileEntry;
use acloud_core::chat::{Membership, View};
use acloud_core::files::{Condition, Put};
use acloud_core::shares::{NewGrantee, PasswordChange, ShareTerms};
use acloud_core::{Cloud, Error, StoredBlob};
use acloud_dav::ClientAddress;
use acloud_matrix::Matrix;
use axum::Extension;
use laravel::prelude::*;
use laravel::validation::Valid;
use serde_json::json;

use crate::http::handlers::file_content::client_of;
use crate::http::handlers::file_shares::{RoleName, permissions};
use crate::http::{Failure, Result};
use crate::support::chat::fail;
use crate::support::{Account, views};

const SAVE_ATTEMPTS: u32 = 50;
const TXN_LENGTH: usize = 16;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct Sharing {
    #[validate(min_value(1).message("min_value::min"))]
    file_id: i64,
    #[validate(required.message("required"))]
    role: RoleName,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct Saving {
    #[validate(min_value(1).message("min_value::min"))]
    folder_id: i64,
}

pub async fn share(
    Authenticated(account): Authenticated<Account>,
    Params(room): Params<String>,
    matrix: Inject<Matrix>,
    cloud: Inject<Cloud>,
    address: Option<Extension<ClientAddress>>,
    Valid(input): Valid<Sharing>,
) -> Result<Redirect> {
    if cloud.chat.view(&room, account.user.id).await? != View::Joined {
        return Err(laravel::abort(404).into());
    }
    if cloud
        .chat
        .state_event_for(&room, account.user.id, "m.room.encryption", "")
        .await?
        .is_some()
    {
        return Err(laravel::abort(403).into());
    }
    let entry = cloud.files.find(account.user.id, input.file_id).await?;
    let members = cloud.chat.member_user_ids(&room, Membership::Join).await?;
    for member in members
        .into_iter()
        .filter(|member| *member != account.user.id)
    {
        let terms = ShareTerms {
            permissions: permissions(input.role),
            expires_at: None,
            password: PasswordChange::Keep,
        };
        let grantee = NewGrantee::User(member);
        match cloud
            .shares
            .create(account.user.id, input.file_id, grantee, terms)
            .await
        {
            Ok(created) => {
                cloud
                    .chat
                    .record_file_share(&room, member, account.user.id, created.id)
                    .await?;
            }
            Err(Error::AlreadyExists(_)) => {}
            Err(error) => return Err(error.into()),
        }
    }
    let role = if matches!(input.role, RoleName::Editor) {
        "editor"
    } else {
        "viewer"
    };
    let content = json!({
        "msgtype": "m.text",
        "body": entry.name,
        "org.acloud.file": { "id": input.file_id, "name": entry.name, "role": role },
    });
    let actor = matrix
        .web_session(account.user.id, &client_of(address))
        .await
        .map_err(|error| fail(&error))?;
    let txn = acloud_core::secret::random_token(TXN_LENGTH);
    matrix
        .web_send(&actor, &room, &txn, content)
        .await
        .map_err(|error| fail(&error))?;

    Ok(Redirect::back())
}

pub async fn save(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<String>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<Saving>,
) -> Result<Json<FileEntry>> {
    if !cloud.chat.media_visible_to(account.user.id, &id).await? {
        return Err(laravel::abort(404).into());
    }
    let media = cloud.chat.media(&id).await?;
    let name = media.filename.clone().unwrap_or_else(|| "file".to_owned());
    for attempt in 0..=SAVE_ATTEMPTS {
        let candidate = if attempt == 0 {
            name.clone()
        } else {
            crate::support::names::numbered(&name, attempt)
        };
        let blob = StoredBlob {
            hash: media.blob.clone(),
            size: media.size,
        };
        let put = Put {
            condition: Condition::MustNotExist,
            ..Put::new(input.folder_id, candidate, blob)
        };
        match cloud.files.put(account.user.id, put).await {
            Ok(written) => return Ok(Json(views::file_entry(&written.entry))),
            Err(Error::AlreadyExists(_) | Error::Changed) => {}
            Err(error) => return Err(Failure::from(error)),
        }
    }

    Err(laravel::abort_with(409, "already_exists").into())
}
