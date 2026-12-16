use laravel::auth::Auth;
use laravel::http::{Next, Request, Response, middleware};

use crate::support::Account;

#[middleware]
pub async fn ensure_admin(
    auth: Auth<Account>,
    request: Request,
    next: Next,
) -> laravel::Result<Response> {
    let is_admin = auth
        .user()
        .await?
        .is_some_and(|account| account.user.is_admin);
    laravel::abort_unless(is_admin, 403)?;

    Ok(next.run(request).await)
}
