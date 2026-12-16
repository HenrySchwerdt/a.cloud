mod auth;
mod cal;
mod chunking;
mod conditions;
mod date;
mod dispatch;
mod error;
mod files_row;
mod files_row_extras;
mod get;
mod headers;
mod ifheader;
mod instance;
mod known;
mod locking;
mod locks;
mod meta;
mod ops;
mod path;
mod permissions;
mod propfind;
mod proppatch;
mod props;
mod put;
mod range;
mod render;
mod report;
mod resolve;
mod rows;
mod search;
mod state;
mod trash;
mod xml;

use std::sync::Arc;

use acloud_core::Cloud;
use axum::Router;
use axum::routing::any;

pub use instance::instance_id;

#[derive(Clone, Debug)]
pub struct ClientAddress(pub String);

const MOUNTS: [&str; 6] = [
    "/remote.php/dav",
    "/remote.php/dav/",
    "/remote.php/dav/{*path}",
    "/remote.php/webdav",
    "/remote.php/webdav/",
    "/remote.php/webdav/{*path}",
];

async fn well_known() -> axum::response::Response {
    let mut response = axum::response::Response::new(axum::body::Body::empty());
    *response.status_mut() = axum::http::StatusCode::MOVED_PERMANENTLY;
    response.headers_mut().insert(
        axum::http::header::LOCATION,
        axum::http::HeaderValue::from_static("/remote.php/dav/"),
    );
    response
}

pub fn router(cloud: Cloud) -> Router {
    let dav = Arc::new(state::Dav::new(cloud));
    let discovery = Router::new()
        .route("/.well-known/caldav", any(well_known))
        .route("/.well-known/carddav", any(well_known));
    MOUNTS
        .iter()
        .fold(Router::new(), |router, mount| {
            router.route(mount, any(dispatch::handle))
        })
        .with_state(dav)
        .merge(discovery)
}
