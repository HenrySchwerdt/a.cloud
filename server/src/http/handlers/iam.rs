use acloud_api::{
    IamAccessCheckView, IamCatalogueView, IamRuleView, IamWhatCanView, IamWhoCanEntry,
};
use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, iam_views as views};

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct ResourceInput {
    #[validate(required.message("required"), one_of("system", "space", "page", "project"))]
    pub kind: String,
    pub id: i64,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct PrincipalInput {
    #[validate(required.message("required"), one_of("user", "group"))]
    pub kind: String,
    pub id: i64,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct RuleInput {
    #[validate(required.message("required"), max_length(120).message("max_length::max"))]
    pub name: String,
    #[validate(max_length(1000).message("max_length::max"))]
    pub description: Option<String>,
    #[validate(required.message("required"), one_of("allow", "deny"))]
    pub effect: String,
    pub actions: Vec<String>,
    pub principal: Option<PrincipalInput>,
    pub scope: Option<ResourceInput>,
    #[validate(required.message("required"), one_of("always", "role_below"))]
    pub condition: String,
    pub condition_role: Option<String>,
    pub enabled: bool,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct CheckInput {
    pub user_id: i64,
    #[validate(required.message("required"))]
    pub action: String,
    pub resource: ResourceInput,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct WhoCanInput {
    #[validate(required.message("required"))]
    pub action: String,
    pub resource: ResourceInput,
}

fn request(input: RuleInput) -> acloud_api::IamRuleRequest {
    acloud_api::IamRuleRequest {
        name: input.name,
        description: input.description,
        effect: input.effect,
        actions: input.actions,
        principal: input.principal.map(|p| acloud_api::IamPrincipalView {
            kind: p.kind,
            id: p.id,
        }),
        scope: input.scope.map(reference),
        condition: input.condition,
        condition_role: input.condition_role,
        enabled: input.enabled,
    }
}

fn reference(input: ResourceInput) -> acloud_api::IamResourceRef {
    acloud_api::IamResourceRef {
        kind: input.kind,
        id: input.id,
    }
}

pub async fn catalogue() -> Json<IamCatalogueView> {
    Json(views::catalogue())
}

pub async fn rules(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<IamRuleView>>> {
    let rules = cloud.iam.list_rules(account.user.id).await?;

    Ok(Json(rules.iter().map(views::rule).collect()))
}

pub async fn store(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<RuleInput>,
) -> Result<Json<IamRuleView>> {
    let fields = views::rule_fields(&request(input))?;
    let rule = cloud.iam.create_rule(account.user.id, &fields).await?;

    Ok(Json(views::rule(&rule)))
}

pub async fn update(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<RuleInput>,
) -> Result<Json<IamRuleView>> {
    let fields = views::rule_fields(&request(input))?;
    let rule = cloud.iam.update_rule(account.user.id, id, &fields).await?;

    Ok(Json(views::rule(&rule)))
}

pub async fn destroy(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    cloud.iam.delete_rule(account.user.id, id).await?;

    Ok(Redirect::back())
}

pub async fn check(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<CheckInput>,
) -> Result<Json<IamAccessCheckView>> {
    let resource = views::resource(&reference(input.resource))?;
    let found = cloud
        .iam
        .explain(account.user.id, input.user_id, &input.action, resource)
        .await?;

    Ok(Json(views::explanation(&found)))
}

pub async fn who_can(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<WhoCanInput>,
) -> Result<Json<Vec<IamWhoCanEntry>>> {
    let resource = views::resource(&reference(input.resource))?;
    let found = cloud
        .iam
        .who_can(account.user.id, &input.action, resource)
        .await?;

    Ok(Json(found.iter().map(views::who_can).collect()))
}

pub async fn what_can(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Json<IamWhatCanView>> {
    let found = cloud.iam.what_can(account.user.id, id).await?;

    Ok(Json(views::what_can(&found)))
}
