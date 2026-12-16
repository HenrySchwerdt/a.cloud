use acloud_core::Cloud;
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

use crate::config::{CallsConfig, CloudConfig};
use crate::support::{Account, notification_feed, views};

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
        let me = inertia::lazy(async move || -> laravel::Result<Option<acloud_api::Me>> {
            let Some(account) = account else {
                return Ok(None);
            };
            let usage = cloud.files.usage(account.user.id).await?;

            let start_page = cloud
                .home
                .start_page(account.user.id)
                .await
                .unwrap_or_else(|_| "home".to_owned());

            Ok(Some(views::me(&account.user, usage, start_page)))
        });

        let password_min_length = acloud_core::users::MIN_PASSWORD_LENGTH;

        Ok(
            props! { product, calls, passwordMinLength => password_min_length, me => me, notifications => notifications },
        )
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}
