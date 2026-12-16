use acloud_core::Cloud;
use acloud_core::home::Reader;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::Result;
use crate::support::{Account, home_views, places};

const DEFAULT_PAGE: &str = "home";
const ISSUES: usize = 6;

#[laravel::query]
pub struct Zone {
    tz: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct StartPage {
    #[validate(required.message("required"))]
    page: String,
}

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    Query(zone): Query<Zone>,
    cloud: Inject<Cloud>,
) -> Result<Page> {
    let user = &account.user;
    let parts = cloud
        .home
        .read(Reader {
            id: user.id,
            is_admin: user.is_admin,
            time_zone: zone.tz.as_deref(),
        })
        .await;
    let start_page = cloud
        .home
        .start_page(user.id)
        .await
        .unwrap_or_else(|_| DEFAULT_PAGE.to_owned());
    let mut home = home_views::home(parts, start_page);
    if let Some(recent) = home.recent.as_mut() {
        places::fill(&cloud, user.id, recent).await;
    }

    home.issues = cloud
        .projects
        .work(user.id)
        .await
        .map(|work| {
            work.assigned
                .into_iter()
                .take(ISSUES)
                .map(home_views::issue)
                .collect()
        })
        .unwrap_or_default();

    Ok(inertia::render("home/Home", props! { home }))
}

#[laravel::auth::page(home)]
pub async fn landing(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
) -> Result<Redirect> {
    let page = cloud
        .home
        .start_page(account.user.id)
        .await
        .unwrap_or_else(|_| DEFAULT_PAGE.to_owned());

    Ok(Redirect::to(if page == "files" {
        "/files"
    } else {
        "/home"
    }))
}

pub async fn choose(
    Authenticated(account): Authenticated<Account>,
    cloud: Inject<Cloud>,
    Valid(input): Valid<StartPage>,
) -> Result<Redirect> {
    cloud
        .home
        .set_start_page(account.user.id, &input.page)
        .await?;

    Ok(Redirect::back())
}
