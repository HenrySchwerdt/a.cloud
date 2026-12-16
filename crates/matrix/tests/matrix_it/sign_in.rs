use axum::http::StatusCode;
use serde_json::json;
use sqlx::PgPool;

use crate::common::{Harness, PASSWORD};

const LOGIN: &str = "/_matrix/client/v3/login";

fn password_body(user: &str, password: &str) -> serde_json::Value {
    json!({ "type": "m.login.password", "identifier": { "type": "m.id.user", "user": user }, "password": password })
}

#[sqlx::test(migrations = "../core/migrations")]
async fn password_login_returns_a_working_token(db: PgPool) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    let reply = h
        .call("POST", LOGIN, None, Some(password_body("alice", PASSWORD)))
        .await;
    assert_eq!(reply.status, StatusCode::OK);
    assert_eq!(reply.body["user_id"], "@alice:chat.example");
    let token = reply.body["access_token"].as_str().unwrap();
    let who = h
        .call(
            "GET",
            "/_matrix/client/v3/account/whoami",
            Some(token),
            None,
        )
        .await;
    assert_eq!(who.body["user_id"], "@alice:chat.example");
    assert_eq!(who.body["device_id"], reply.body["device_id"]);
    let flows = h.call("GET", LOGIN, None, None).await;
    assert_eq!(flows.body["flows"][0]["type"], "m.login.password");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn wrong_passwords_are_refused_and_throttled(db: PgPool) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    for _ in 0..5 {
        let reply = h
            .call("POST", LOGIN, None, Some(password_body("alice", "nope")))
            .await;
        assert_eq!(reply.status, StatusCode::FORBIDDEN);
        assert_eq!(reply.body["errcode"], "M_FORBIDDEN");
    }
    let mut limited = false;
    for _ in 0..8 {
        let reply = h
            .call("POST", LOGIN, None, Some(password_body("alice", PASSWORD)))
            .await;
        limited |= reply.status == StatusCode::TOO_MANY_REQUESTS
            && reply.body["errcode"] == "M_LIMIT_EXCEEDED";
    }
    assert!(limited);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn accounts_with_a_second_factor_cannot_use_the_password(db: PgPool) {
    let h = Harness::new(db).await;
    let id = h.member("alice").await;
    h.cloud
        .identity
        .factors
        .begin_totp(id, "sealed")
        .await
        .unwrap();
    h.cloud.identity.factors.confirm_totp(id, 1).await.unwrap();
    let reply = h
        .call("POST", LOGIN, None, Some(password_body("alice", PASSWORD)))
        .await;
    assert_eq!(reply.status, StatusCode::FORBIDDEN);
    assert!(
        reply.body["error"]
            .as_str()
            .unwrap()
            .contains("second factor")
    );
}

#[sqlx::test(migrations = "../core/migrations")]
async fn login_tokens_work_once(db: PgPool) {
    let h = Harness::new(db).await;
    let id = h.member("alice").await;
    let token = h.cloud.chat.issue_login_token(id, 60).await.unwrap();
    let body = json!({ "type": "m.login.token", "token": token });
    let first = h.call("POST", LOGIN, None, Some(body.clone())).await;
    assert_eq!(first.status, StatusCode::OK);
    assert_eq!(first.body["user_id"], "@alice:chat.example");
    let second = h.call("POST", LOGIN, None, Some(body)).await;
    assert_eq!(second.status, StatusCode::FORBIDDEN);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn logout_and_device_delete_kill_the_token_at_once(db: PgPool) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    let first = h.login("alice").await;
    let second = h.login("alice").await;
    let out = h
        .call("POST", "/_matrix/client/v3/logout", Some(&first), None)
        .await;
    assert_eq!(out.status, StatusCode::OK);
    let dead = h
        .call(
            "GET",
            "/_matrix/client/v3/account/whoami",
            Some(&first),
            None,
        )
        .await;
    assert_eq!(dead.status, StatusCode::UNAUTHORIZED);
    assert_eq!(dead.body["errcode"], "M_UNKNOWN_TOKEN");
    let list = h
        .call("GET", "/_matrix/client/v3/devices", Some(&second), None)
        .await;
    let device = list.body["devices"][0]["device_id"]
        .as_str()
        .unwrap()
        .to_owned();
    let path = format!("/_matrix/client/v3/devices/{device}");
    let challenge = h.call("DELETE", &path, Some(&second), None).await;
    assert_eq!(challenge.status, StatusCode::UNAUTHORIZED);
    assert!(challenge.body["flows"][0]["stages"][0] == "m.login.password");
    let wrong = h
        .call(
            "DELETE",
            &path,
            Some(&second),
            Some(json!({ "auth": { "type": "m.login.password", "password": "bad" } })),
        )
        .await;
    assert_eq!(wrong.status, StatusCode::UNAUTHORIZED);
    let ok = h
        .call(
            "DELETE",
            &path,
            Some(&second),
            Some(json!({ "auth": { "type": "m.login.password", "password": PASSWORD } })),
        )
        .await;
    assert_eq!(ok.status, StatusCode::OK);
    let gone = h
        .call(
            "GET",
            "/_matrix/client/v3/account/whoami",
            Some(&second),
            None,
        )
        .await;
    assert_eq!(gone.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn logout_all_and_account_disable_end_every_session(db: PgPool) {
    let h = Harness::new(db).await;
    let id = h.member("alice").await;
    h.member("bob").await;
    let a = h.login("alice").await;
    let b = h.login("alice").await;
    let bob = h.login("bob").await;
    h.call("POST", "/_matrix/client/v3/logout/all", Some(&a), None)
        .await;
    for token in [&a, &b] {
        let reply = h
            .call(
                "GET",
                "/_matrix/client/v3/account/whoami",
                Some(token),
                None,
            )
            .await;
        assert_eq!(reply.status, StatusCode::UNAUTHORIZED);
    }
    let fresh = h.login("alice").await;
    let user = h.cloud.users.find(id).await.unwrap();
    h.cloud
        .users
        .update(
            id,
            &acloud_core::users::UserUpdate {
                display_name: user.display_name,
                email: None,
                is_admin: false,
                is_disabled: true,
                quota_bytes: None,
            },
        )
        .await
        .unwrap();
    let reply = h
        .call(
            "GET",
            "/_matrix/client/v3/account/whoami",
            Some(&fresh),
            None,
        )
        .await;
    assert_eq!(reply.status, StatusCode::UNAUTHORIZED);
    let still = h
        .call("GET", "/_matrix/client/v3/account/whoami", Some(&bob), None)
        .await;
    assert_eq!(still.status, StatusCode::OK);
}

#[sqlx::test(migrations = "../core/migrations")]
async fn devices_can_be_listed_and_renamed(db: PgPool) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    let token = h.login("alice").await;
    let list = h
        .call("GET", "/_matrix/client/v3/devices", Some(&token), None)
        .await;
    let device = list.body["devices"][0]["device_id"]
        .as_str()
        .unwrap()
        .to_owned();
    let path = format!("/_matrix/client/v3/devices/{device}");
    h.call(
        "PUT",
        &path,
        Some(&token),
        Some(json!({ "display_name": "Phone" })),
    )
    .await;
    let shown = h.call("GET", &path, Some(&token), None).await;
    assert_eq!(shown.body["display_name"], "Phone");
    let missing = h
        .call("GET", "/_matrix/client/v3/account/whoami", None, None)
        .await;
    assert_eq!(missing.body["errcode"], "M_MISSING_TOKEN");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn profile_shows_and_changes_only_your_own_display_name(db: PgPool) {
    let h = Harness::new(db).await;
    h.member("alice").await;
    h.member("bob").await;
    let alice = h.login("alice").await;
    let seen = h
        .call(
            "GET",
            "/_matrix/client/v3/profile/@bob:chat.example",
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(
        seen.body["displayname"], "bob",
        "{} {}",
        seen.status, seen.body
    );
    let own = h
        .call(
            "PUT",
            "/_matrix/client/v3/profile/@alice:chat.example/displayname",
            Some(&alice),
            Some(json!({ "displayname": "Alice A" })),
        )
        .await;
    assert_eq!(own.status, StatusCode::OK);
    let other = h
        .call(
            "PUT",
            "/_matrix/client/v3/profile/@bob:chat.example/displayname",
            Some(&alice),
            Some(json!({ "displayname": "x" })),
        )
        .await;
    assert_eq!(other.status, StatusCode::FORBIDDEN);
    let again = h
        .call(
            "GET",
            "/_matrix/client/v3/profile/@alice:chat.example/displayname",
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(again.body["displayname"], "Alice A");
    let unknown = h
        .call(
            "GET",
            "/_matrix/client/v3/profile/@ghost:chat.example",
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(unknown.status, StatusCode::NOT_FOUND);
    let presence = h
        .call(
            "GET",
            "/_matrix/client/v3/presence/@bob:chat.example/status",
            Some(&alice),
            None,
        )
        .await;
    assert_eq!(presence.body["presence"], "offline");
}

#[sqlx::test(migrations = "../core/migrations")]
async fn unknown_matrix_paths_answer_in_the_matrix_error_format(db: PgPool) {
    let h = Harness::new(db).await;
    let reply = h
        .call("GET", "/_matrix/client/v3/does/not/exist", None, None)
        .await;
    assert_eq!(reply.status, StatusCode::NOT_FOUND);
    assert_eq!(reply.body["errcode"], "M_UNRECOGNIZED");
    let known = h.call("GET", "/_matrix/client/versions", None, None).await;
    assert_eq!(known.status, StatusCode::OK);
}
