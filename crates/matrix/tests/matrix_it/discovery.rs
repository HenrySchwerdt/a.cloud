use axum::http::StatusCode;
use sqlx::PgPool;

use crate::common::Harness;

#[sqlx::test(migrations = "../core/migrations")]
async fn versions_announce_simplified_sliding_sync(db: PgPool) {
    let h = Harness::new(db).await;
    let reply = h.call("GET", "/_matrix/client/versions", None, None).await;
    assert_eq!(reply.status, StatusCode::OK);
    assert_eq!(
        reply.body["unstable_features"]["org.matrix.simplified_msc3575"],
        true
    );
    assert!(
        reply.body["versions"]
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v == "v1.6")
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn well_known_points_at_the_public_url_and_the_call_service(db: PgPool) {
    let h = Harness::with(db, Some("https://lk.example")).await;
    let reply = h
        .call("GET", "/.well-known/matrix/client", None, None)
        .await;
    assert_eq!(
        reply.body["m.homeserver"]["base_url"],
        "https://chat.example"
    );
    assert_eq!(
        reply.body["org.matrix.msc4143.rtc_foci"][0]["livekit_service_url"],
        "https://lk.example"
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn well_known_omits_calls_when_not_configured(db: PgPool) {
    let h = Harness::new(db).await;
    let reply = h
        .call("GET", "/.well-known/matrix/client", None, None)
        .await;
    assert!(reply.body.get("org.matrix.msc4143.rtc_foci").is_none());
}

#[sqlx::test(migrations = "../core/migrations")]
async fn capabilities_name_room_version_12_and_forbid_password_change(db: PgPool) {
    let h = Harness::new(db).await;
    let reply = h
        .call("GET", "/_matrix/client/v3/capabilities", None, None)
        .await;
    assert_eq!(
        reply.body["capabilities"]["m.room_versions"]["default"],
        "12"
    );
    assert_eq!(
        reply.body["capabilities"]["m.change_password"]["enabled"],
        false
    );
}
