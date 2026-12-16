use laravel::http::{Next, Request, Response, middleware};

use crate::config::CallsConfig;

#[middleware]
pub async fn ensure_calls(request: Request, next: Next) -> laravel::Result<Response> {
    let enabled = laravel::config().section::<CallsConfig>().enabled();
    laravel::abort_unless(enabled, 404)?;

    Ok(next.run(request).await)
}
