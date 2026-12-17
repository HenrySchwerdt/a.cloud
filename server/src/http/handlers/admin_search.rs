use acloud_api::{SearchBacklog, SearchEmbeddingSettings, SearchSettings};
use acloud_core::Cloud;
use acloud_core::search::{EmbeddingChange, EmbeddingSettings, Kind};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, search_views};

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct Embeddings {
    enabled: bool,
    remote: bool,
    #[serde(default)]
    endpoint: Option<String>,
    #[serde(default)]
    model: Option<String>,
    #[serde(default)]
    rerank: bool,
    #[serde(default)]
    confirm_remote: bool,
    #[serde(default)]
    kinds: Option<Vec<String>>,
}

fn settings_view(found: &EmbeddingSettings) -> SearchEmbeddingSettings {
    SearchEmbeddingSettings {
        enabled: found.enabled,
        remote: found.remote,
        endpoint: found.endpoint.clone(),
        model: found.model.clone(),
        rerank: found.rerank,
        confirmed_by: found.confirmed_by,
        kinds: found
            .kinds
            .iter()
            .map(|kind| search_views::kind(*kind))
            .collect(),
    }
}

async fn view(cloud: &Cloud) -> Result<SearchSettings> {
    let backlog = cloud.search.backlog().await?;
    Ok(SearchSettings {
        embeddings: settings_view(&cloud.search.embedding_settings().await?),
        backlog: SearchBacklog {
            pending: backlog.pending,
            claimed: backlog.claimed,
            dead: backlog.dead,
        },
        vectors_available: cloud.search.vectors_ready().await?,
        embedder_available: cloud.search.has_embedder(),
    })
}

pub async fn show(cloud: Inject<Cloud>) -> Result<Page> {
    let settings = view(&cloud).await?;

    Ok(inertia::render("admin/Search", props! { settings }))
}

pub async fn update(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<Embeddings>,
) -> Result<Json<SearchSettings>> {
    let kinds = input.kinds.map(|names| {
        names
            .iter()
            .filter_map(|name| Kind::parse(name))
            .collect::<Vec<_>>()
    });
    cloud
        .search
        .configure_embeddings(
            account.user.id,
            &EmbeddingChange {
                enabled: input.enabled,
                remote: input.remote,
                endpoint: input.endpoint.unwrap_or_default(),
                model: input.model.unwrap_or_default(),
                rerank: input.rerank,
                confirm_remote: input.confirm_remote,
                kinds,
            },
        )
        .await?;

    Ok(Json(view(&cloud).await?))
}
