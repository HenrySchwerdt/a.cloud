use acloud_api::{GroupView, TeamFolderView};
use acloud_core::Cloud;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::{Failure, Result};
use crate::support::views;

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct NewTeamFolder {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(min_value(0))]
    quota_bytes: Option<i64>,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct TeamFolderChanges {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(min_value(0))]
    quota_bytes: Option<i64>,
}

pub async fn index(cloud: Inject<Cloud>) -> Result<Page> {
    let folders: Vec<TeamFolderView> = cloud
        .teams
        .list()
        .await?
        .iter()
        .map(views::team_folder)
        .collect();
    let groups: Vec<GroupView> = cloud
        .groups
        .list()
        .await?
        .iter()
        .map(views::group)
        .collect();

    Ok(inertia::render(
        "admin/TeamFolders",
        props! { folders, groups },
    ))
}

pub async fn store(cloud: Inject<Cloud>, Valid(input): Valid<NewTeamFolder>) -> Result<Redirect> {
    cloud
        .teams
        .create(&input.name, input.quota_bytes)
        .await
        .map_err(|error| Failure::on_field(error, "name"))?;

    Ok(Redirect::back())
}

pub async fn update(
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<TeamFolderChanges>,
) -> Result<Redirect> {
    let current = cloud.teams.find(id).await?;
    if current.name != input.name {
        cloud
            .teams
            .rename(id, &input.name)
            .await
            .map_err(|error| Failure::on_field(error, "name"))?;
    }
    cloud.teams.set_quota(id, input.quota_bytes).await?;

    Ok(Redirect::back())
}

pub async fn destroy(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Redirect> {
    cloud.teams.delete(id).await?;

    Ok(Redirect::back())
}

pub async fn restore(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Redirect> {
    cloud
        .teams
        .restore(id)
        .await
        .map_err(|error| Failure::on_field(error, "name"))?;

    Ok(Redirect::back())
}

pub async fn purge(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Redirect> {
    cloud.teams.purge(id).await?;

    Ok(Redirect::back())
}
