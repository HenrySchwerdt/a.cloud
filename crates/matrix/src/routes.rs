use acloud_core::Cloud;
use axum::Router;
use axum::extract::{DefaultBodyLimit, Request};
use axum::http::{HeaderValue, Method, StatusCode, header};
use axum::middleware::{Next, from_fn};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post, put};

use crate::config::MatrixConfig;
use crate::{backup, create, cross_signing, keys, to_device, devices, directory, discovery, ephemeral, login, membership, profile, room_api, send, sync};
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
        .route("/createRoom", post(create::create))
        .route("/user_directory/search", post(directory::search))
        .route("/joined_rooms", get(room_api::joined_rooms))
        .route("/join/{room}", post(membership::join))
        .route("/rooms/{room}/join", post(membership::join_room))
        .route("/rooms/{room}/leave", post(membership::leave))
        .route("/rooms/{room}/forget", post(membership::forget))
        .route("/rooms/{room}/invite", post(membership::invite))
        .route("/rooms/{room}/kick", post(membership::kick))
        .route("/rooms/{room}/ban", post(membership::ban))
        .route("/rooms/{room}/unban", post(membership::unban))
        .route("/rooms/{room}/state", get(room_api::state))
        .route(
            "/rooms/{room}/state/{kind}",
            get(room_api::state_event_keyless).put(room_api::set_state_keyless),
        )
        .route(
            "/rooms/{room}/state/{kind}/{key}",
            get(room_api::state_event).put(room_api::set_state),
        )
        .route("/rooms/{room}/members", get(room_api::members))
        .route("/rooms/{room}/joined_members", get(room_api::joined_members))
        .route("/rooms/{room}/send/{kind}/{txn}", put(send::send))
        .route("/rooms/{room}/redact/{event}/{txn}", put(send::redact))
        .route("/rooms/{room}/messages", get(send::messages))
        .route("/rooms/{room}/event/{event}", get(send::event))
        .route("/rooms/{room}/context/{event}", get(send::context))
        .route("/sync", get(sync::sync))
        .route("/keys/upload", post(keys::upload))
        .route("/keys/query", post(keys::query))
        .route("/keys/claim", post(keys::claim))
        .route("/keys/changes", get(keys::changes))
        .route("/keys/device_signing/upload", post(cross_signing::upload))
        .route("/keys/signatures/upload", post(cross_signing::signatures))
        .route("/sendToDevice/{kind}/{txn}", put(to_device::send))
        .route("/room_keys/version", post(backup::create).get(backup::latest))
        .route(
            "/room_keys/version/{version}",
            get(backup::show).put(backup::update).delete(backup::remove),
        )
        .route(
            "/room_keys/keys",
            put(backup::put_all).get(backup::get_all).delete(backup::delete_all),
        )
        .route(
            "/room_keys/keys/{room}",
            put(backup::put_room).get(backup::get_room).delete(backup::delete_room),
        )
        .route(
            "/room_keys/keys/{room}/{session}",
            put(backup::put_session).get(backup::get_session).delete(backup::delete_session),
        )
        .route("/rooms/{room}/typing/{user}", put(ephemeral::typing))
        .route("/rooms/{room}/receipt/{kind}/{event}", post(ephemeral::receipt))
        .route("/rooms/{room}/read_markers", post(ephemeral::read_markers))
        .route(
            "/user/{user}/account_data/{kind}",
            get(ephemeral::get_account_data).put(ephemeral::set_account_data),
        )
        .route(
            "/user/{user}/rooms/{room}/account_data/{kind}",
            get(ephemeral::get_room_account_data).put(ephemeral::set_room_account_data),
        )
        .route("/user/{user}/filter", post(ephemeral::create_filter))
        .route("/user/{user}/filter/{id}", get(ephemeral::get_filter))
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
        .route(
            "/_matrix/client/unstable/org.matrix.simplified_msc3575/sync",
            post(sync::sliding_sync),
        )
        .route(
            "/_matrix/client/unstable/org.matrix.msc4186/sync",
            post(sync::sliding_sync),
        )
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
