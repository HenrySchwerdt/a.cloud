use acloud_core::Cloud;
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

use crate::config::{CallsConfig, CloudConfig};
use crate::support::{Account, notification_feed, suite, views};

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let product = laravel::config()
            .section::<CloudConfig>()
            .product_name
            .clone();
        let calls = laravel::config().section::<CallsConfig>().enabled();
        let account: Option<Account> = request.user().await?;
        let cloud = laravel::resolve::<Cloud>().await?;
        let signed_in = account.as_ref().map(|account| account.user.id);
        let feed_cloud = cloud.clone();
        let notifications = inertia::defer(
            async move || -> laravel::Result<Option<acloud_api::NotificationFeed>> {
                match signed_in {
                    Some(user_id) => Ok(Some(notification_feed::feed(&feed_cloud, user_id).await?)),
                    None => Ok(None),
                }
            },
        );
        let badges_cloud = cloud.clone();
        let badges = inertia::defer(
            async move || -> laravel::Result<Option<acloud_api::SuiteBadges>> {
                match signed_in {
                    Some(user_id) => Ok(Some(suite::badges(&badges_cloud, user_id).await)),
                    None => Ok(None),
                }
            },
        );

        let preferences_cloud = cloud.clone();
        let preferences = inertia::lazy(
            async move || -> laravel::Result<Option<acloud_api::Preferences>> {
                match signed_in {
                    Some(user_id) => Ok(Some(acloud_api::Preferences {
                        theme: preferences_cloud.home.theme(user_id).await?,
                    })),
                    None => Ok(None),
                }
            },
        );
        let me = inertia::lazy(async move || -> laravel::Result<Option<acloud_api::Me>> {
            let Some(account) = account else {
                return Ok(None);
            };
            let usage = cloud.files.usage(account.user.id).await?;
            let zone = cloud.profiles.time_zone(account.user.id).await?;
            let avatar = cloud.profiles.avatar_version(account.user.id).await?;

            Ok(Some(views::me(&account.user, usage, zone, avatar)))
        });

        let instance = instance_info(&*laravel::resolve::<Cloud>().await?).await?;
        let password_min_length = acloud_core::users::minimum_password_length();

        Ok(
            props! { product, calls, instance, passwordMinLength => password_min_length, me => me, notifications => notifications, badges => badges, preferences => preferences },
        )
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}

async fn instance_info(cloud: &Cloud) -> laravel::Result<acloud_api::InstanceInfo> {
    let found = cloud
        .instance
        .read()
        .await
        .map_err(|error| laravel::Error::new(500, error))?;

    Ok(acloud_api::InstanceInfo {
        name: found.name,
        language: found.language,
        logo_version: found.logo_version,
        disabled_apps: found.disabled_apps,
    })
}
