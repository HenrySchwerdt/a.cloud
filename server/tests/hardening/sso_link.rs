use acloud_core::Cloud;
use acloud_core::identity::SsoClaims;
use laravel::testing::prelude::*;
use serde_json::{Value, json};

use crate::support;

fn pending_for(user_id: i64) -> Value {
    let claims = SsoClaims {
        issuer: "https://issuer.example".to_owned(),
        subject: "subject-1".to_owned(),
        email: Some("alice@example.org".to_owned()),
        email_verified: true,
        ..SsoClaims::default()
    };

    json!({ "sso": { "link": [1, claims, user_id] } })
}

#[laravel::test(app = support::app)]
async fn a_pending_link_cannot_be_confirmed_by_somebody_else(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let bob = support::member(&app, "bob", false).await;
    let cloud = app.resolve::<Cloud>().await;

    app.post("/account/sso/confirm")
        .acting_as(&bob)
        .with_session(pending_for(alice.user.id))
        .await
        .assert_redirect_to("/account/security");
    app.get("/account/sso/confirm")
        .acting_as(&bob)
        .with_session(pending_for(alice.user.id))
        .await
        .assert_redirect_to("/account/security");

    assert!(
        cloud
            .identity
            .links
            .list(bob.user.id)
            .await
            .expect("links")
            .is_empty()
    );
    assert!(
        cloud
            .identity
            .links
            .list(alice.user.id)
            .await
            .expect("links")
            .is_empty()
    );
}

#[laravel::test(app = support::app)]
async fn signing_in_as_somebody_else_drops_a_pending_link(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    support::member(&app, "bob", false).await;

    let bob_in = app
        .post("/login")
        .with_session(pending_for(alice.user.id))
        .form([("login", "bob"), ("password", support::PASSWORD)])
        .await;
    bob_in.assert_authenticated();

    app.get("/account/sso/confirm")
        .with_cookies_from(&bob_in)
        .await
        .assert_redirect_to("/account/security");
    assert!(bob_in.session("sso.link").is_none());
}
