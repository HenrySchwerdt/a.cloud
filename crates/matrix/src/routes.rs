use acloud_core::Cloud;
use axum::Router;
use axum::extract::{DefaultBodyLimit, Request};
use axum::http::{HeaderValue, Method, StatusCode, header};
use axum::middleware::{Next, from_fn};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post, put};

use crate::config::MatrixConfig;
use crate::{devices, discovery, login, profile};
use crate::state::Matrix;

const BODY_LIMIT: usize = 2 * 1024 * 1024;

fn client() -> Router<Matrix> {
    Router::new()
        .route("/capabilities", get(discovery::capabilities))
        .route("/login", get(login::flows).post(login::login))
        .route("/logout", post(login::logout))
        .route("/logout/all", post(login::logout_all))
        .route("/account/whoami", get(login::whoami))
        .route("/profile/{user_id}", get(profile::show))
        .route(
            "/profile/{user_id}/displayname",
            get(profile::displayname).put(profile::set_displayname),
        )
        .route("/profile/{user_id}/avatar_url", get(profile::avatar_url))
        .route(
            "/presence/{user_id}/status",
            get(profile::presence).put(profile::set_presence),
        )
        .route("/devices", get(devices::list))
        .route("/delete_devices", post(devices::remove_many))
        .route(
            "/devices/{device_id}",
            get(devices::show).put(devices::rename).delete(devices::remove),
        )
}

pub fn router(cloud: Cloud, config: MatrixConfig) -> Router {
    let state = Matrix::new(cloud, config);
    Router::new()
        .route("/_matrix/client/versions", get(discovery::versions))
        .route("/.well-known/matrix/client", get(discovery::well_known))
        .nest("/_matrix/client/v3", client())
        .nest("/_matrix/client/r0", client())
        .layer(DefaultBodyLimit::max(BODY_LIMIT))
        .layer(from_fn(cors))
        .with_state(state)
}

async fn cors(request: Request, next: Next) -> Response {
    let mut response = if request.method() == Method::OPTIONS {
        StatusCode::OK.into_response()
    } else {
        next.run(request).await
    };
    let headers = response.headers_mut();
    for (name, value) in [
        (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
        (
            header::ACCESS_CONTROL_ALLOW_METHODS,
            "GET, POST, PUT, DELETE, OPTIONS",
        ),
        (
            header::ACCESS_CONTROL_ALLOW_HEADERS,
            "Origin, X-Requested-With, Content-Type, Accept, Authorization",
        ),
    ] {
        headers.insert(name, HeaderValue::from_static(value));
    }
    response
}
