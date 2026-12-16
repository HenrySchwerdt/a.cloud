use acloud_api::{
    WikiNode, WikiPageHit, WikiPublished, WikiRestriction, WikiSaved, WikiTemplate,
    WikiVersionContent,
};
use acloud_core::Cloud;
use laravel::prelude::*;

use crate::http::Result;
use crate::http::handlers::wiki_input::{DraftInput, PublishInput};
use crate::support::{Account, wiki_views as views};

#[laravel::query]
pub struct Parent {
    parent: Option<i64>,
}

#[laravel::query]
pub struct Language {
    lang: Option<String>,
}

#[laravel::query]
pub struct Term {
    #[default]
    q: String,
}

pub async fn tree(
    Authenticated(account): Authenticated<Account>,
    Params(space): Params<i64>,
    Query(parent): Query<Parent>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<WikiNode>>> {
    let found = cloud
        .wiki
        .children(account.user.id, space, parent.parent)
        .await?;

    Ok(Json(views::nodes(&found)))
}

pub async fn templates(
    Authenticated(account): Authenticated<Account>,
    Params(space): Params<i64>,
    Query(language): Query<Language>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<WikiTemplate>>> {
    let found = cloud
        .wiki
        .templates(
            account.user.id,
            space,
            &views::locale(language.lang.as_deref()),
        )
        .await?;

    Ok(Json(found.into_iter().map(views::template).collect()))
}

pub async fn save_draft(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<DraftInput>,
) -> Result<Json<WikiSaved>> {
    let saved_at = cloud
        .wiki
        .save_draft(
            account.user.id,
            id,
            input.title.as_deref().unwrap_or_default(),
            &input.model,
        )
        .await?;

    Ok(Json(WikiSaved { saved_at }))
}

pub async fn publish(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<PublishInput>,
) -> Result<Json<WikiPublished>> {
    let version = cloud
        .wiki
        .publish(
            account.user.id,
            id,
            Some(input.title),
            Some(input.model),
            input.expected_version,
            input.summary.as_deref().unwrap_or_default(),
        )
        .await?;

    Ok(Json(WikiPublished { version }))
}

pub async fn version(
    Authenticated(account): Authenticated<Account>,
    Params((id, number)): Params<(i64, i32)>,
    cloud: Inject<Cloud>,
) -> Result<Json<WikiVersionContent>> {
    let found = cloud.wiki.version(account.user.id, id, number).await?;

    Ok(Json(WikiVersionContent {
        version: views::version(&found.info),
        model: found.doc,
    }))
}

pub async fn restrictions(
    Authenticated(account): Authenticated<Account>,
    Params(id): Params<i64>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<WikiRestriction>>> {
    let found = cloud.wiki.restrictions(account.user.id, id).await?;

    Ok(Json(found.into_iter().map(views::restriction).collect()))
}

pub async fn find(
    Authenticated(account): Authenticated<Account>,
    Query(term): Query<Term>,
    cloud: Inject<Cloud>,
) -> Result<Json<Vec<WikiPageHit>>> {
    let found = cloud.wiki.find_pages(account.user.id, &term.q, 10).await?;

    Ok(Json(found.into_iter().map(views::hit).collect()))
}
