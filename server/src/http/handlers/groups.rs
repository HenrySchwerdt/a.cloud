use acloud_api::{GroupView, Person};
use acloud_core::{Cloud, Error};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::{Failure, Result};
use crate::support::views;

#[laravel::input]
#[validate(authenticated)]
pub struct NewGroup {
    #[validate(required.message("required"), max_length(64).message("max_length::max"))]
    name: String,
}

pub async fn index(cloud: Inject<Cloud>) -> Result<Page> {
    let groups: Vec<GroupView> = cloud
        .groups
        .list()
        .await?
        .iter()
        .map(views::group)
        .collect();

    Ok(inertia::render("admin/Groups", props! { groups }))
}

pub async fn show(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Page> {
    let found = cloud
        .groups
        .list()
        .await?
        .into_iter()
        .find(|group| group.id == id)
        .ok_or(Error::NotFound)?;
    let group = views::group(&found);
    let members: Vec<Person> = cloud
        .groups
        .members(id)
        .await?
        .iter()
        .map(views::person)
        .collect();

    Ok(inertia::render("admin/Group", props! { group, members }))
}

pub async fn store(cloud: Inject<Cloud>, Valid(input): Valid<NewGroup>) -> Result<Redirect> {
    cloud
        .groups
        .create(&input.name)
        .await
        .map_err(|error| Failure::on_field(error, "name"))?;

    Ok(Redirect::back())
}

pub async fn destroy(Params(id): Params<i64>, cloud: Inject<Cloud>) -> Result<Redirect> {
    cloud.groups.delete(id).await?;

    Ok(Redirect::to("/admin/groups"))
}
