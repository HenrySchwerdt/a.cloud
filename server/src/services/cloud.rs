use std::sync::Arc;

use acloud_core::transfers::Transfers;
use acloud_core::{Cloud, CloudConfig as CoreConfig};
use acloud_embed::{EndpointSource, HttpEmbedder};
use laravel::container::Registrar;

use super::extract::Extract;
use super::{Accounts, Avatars, Office, Thumbnails};
use acloud_mail::web::WebMail;

use crate::config::{CloudConfig, MailConfig};
use crate::http::guards::AppPasswords;

pub fn register(app: &mut Registrar) {
    crate::identity::register(app);
    app.singleton(async |app| {
        let config = app.config().section::<CloudConfig>();
        let core = CoreConfig {
            database_url: config.database_url.clone(),
            data: config.data_dir.clone(),
            max_connections: config.db_max_connections,
        };

        let mut cloud = open(core).await?;
        cloud.search.set_extractor(Arc::new(Extract));
        let remote = embedder(
            &cloud,
            config.embed_url.clone(),
            config.embed_api_key.clone(),
        );
        cloud.search.set_embedder(remote.clone());
        cloud.search.set_reranker(remote);
        cloud.transfers =
            Transfers::limited(config.transfers_per_account, config.transfers_per_address);

        Ok(cloud)
    });
    app.singleton(async |_| Ok(Avatars::new()));
    app.singleton(async |app| {
        let config = app.config().section::<CloudConfig>();
        Ok(Thumbnails::new(config.data_dir.join("thumbnails")))
    });
    app.singleton(async |app| {
        let config = app.config().section::<CloudConfig>();
        Ok(Office::new(
            config.office_binary.clone(),
            config.editor_binary.clone(),
            config.data_dir.join("office"),
        ))
    });
    app.singleton(async |app| {
        let config = acloud_matrix::MatrixConfig {
            public_url: app.config().app.url.clone(),
            rtc_focus_url: None,
            push_allow_local: false,
            thumbnailer: None,
        };
        Ok(acloud_matrix::Matrix::new(
            (*app.resolve::<Cloud>().await?).clone(),
            config,
        ))
    });
    app.singleton(async |app| {
        let settings = app.config().section::<MailConfig>();
        let keys: acloud_mail::smtp::KeyOpener =
            std::sync::Arc::new(|sealed| crate::identity::vault::open(sealed).ok());
        Ok(WebMail::new(
            (*app.resolve::<Cloud>().await?).clone(),
            &settings.hostname,
            keys,
            settings.messages_per_hour,
            settings.recipients_per_hour,
        ))
    });
    app.singleton(async |app| Ok(Accounts::new(app.resolve::<Cloud>().await?)));
    app.singleton(async |app| Ok(AppPasswords::new(app.resolve::<Cloud>().await?)));
}

fn embedder(cloud: &Cloud, url: Option<String>, key: Option<String>) -> Arc<HttpEmbedder> {
    let search = cloud.search.clone();
    let source: EndpointSource = Arc::new(move || {
        let search = search.clone();
        Box::pin(async move { search.embedding_settings().await })
    });
    Arc::new(HttpEmbedder::new(source, url, key))
}

pub async fn open(config: CoreConfig) -> laravel::Result<Cloud> {
    let runtime = tokio::runtime::Handle::current();
    let opened = tokio::task::spawn_blocking(move || runtime.block_on(Cloud::open(&config)))
        .await
        .map_err(laravel::Error::from)?;

    Ok(opened?)
}
