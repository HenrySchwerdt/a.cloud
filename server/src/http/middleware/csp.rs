use laravel::http::header::{HeaderName, HeaderValue};
use laravel::http::{Next, Request, Response, middleware};
use laravel::view;

const NONCE_LENGTH: usize = 32;
const ASSET_PREFIX: &str = "/build/assets/";
const IMMUTABLE: &str = "public, max-age=31536000, immutable";
const HSTS: &str = "max-age=31536000; includeSubDomains";

#[middleware]
pub async fn csp_headers(request: Request, next: Next) -> Response {
    let nonce = laravel::str::random(NONCE_LENGTH);
    view::use_csp_nonce(&nonce);
    let is_https = request.is_secure() || laravel::config().app.url.starts_with("https://");

    let mut response = next.run(request).await;
    let policy = format!(
        "default-src 'self'; script-src 'nonce-{nonce}' 'strict-dynamic'; style-src 'self' 'nonce-{nonce}'; \
         style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; \
         object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    );
    set_default(&mut response, "content-security-policy", &policy);
    set_default(&mut response, "referrer-policy", "same-origin");
    set_default(
        &mut response,
        "permissions-policy",
        "camera=(), microphone=(), geolocation=()",
    );
    set_default(&mut response, "cross-origin-opener-policy", "same-origin");
    if is_https {
        set_default(&mut response, "strict-transport-security", HSTS);
    }
    response
}

#[middleware]
pub async fn cache_build_assets(request: Request, next: Next) -> Response {
    let is_asset = request.path().starts_with(ASSET_PREFIX);
    let mut response = next.run(request).await;
    if is_asset && response.status().is_success() {
        set_default(&mut response, "cache-control", IMMUTABLE);
    }
    response
}

fn set_default(response: &mut Response, name: &'static str, value: &str) {
    let name = HeaderName::from_static(name);
    if response.headers().contains_key(&name) {
        return;
    }
    if let Ok(value) = HeaderValue::from_str(value) {
        response.headers_mut().insert(name, value);
    }
}
