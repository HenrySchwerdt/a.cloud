use acloud_matrix::Matrix;
use laravel::config::Section;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::config::CallsConfig;
use crate::http::Result;
use crate::support::Account;
use crate::support::chat::{self, Open, fail};

#[laravel::query]
pub struct Opened {
    thread: Option<String>,
}

async fn render(
    account: &Account,
    matrix: &Matrix,
    calls: bool,
    room: Option<&str>,
    thread: Option<&str>,
) -> Result<Page> {
    let session = matrix
        .web_session(account.user.id, "web")
        .await
        .map_err(|error| fail(&error))?;
    let open = Open {
        matrix,
        user_id: account.user.id,
        viewer: &session.mxid,
        calls,
        thread,
    };
    let chat = chat::home(&open, room).await?;

    Ok(inertia::render("chat/Index", props! { chat }))
}

pub async fn index(
    Authenticated(account): Authenticated<Account>,
    matrix: Inject<Matrix>,
    config: Section<CallsConfig>,
) -> Result<Page> {
    render(&account, &matrix, config.enabled(), None, None).await
}

pub async fn show(
    Authenticated(account): Authenticated<Account>,
    Params(room): Params<String>,
    Query(opened): Query<Opened>,
    matrix: Inject<Matrix>,
    config: Section<CallsConfig>,
) -> Result<Page> {
    render(
        &account,
        &matrix,
        config.enabled(),
        Some(&room),
        opened.thread.as_deref(),
    )
    .await
}
