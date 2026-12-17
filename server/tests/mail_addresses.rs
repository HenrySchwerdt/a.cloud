#![expect(dead_code, clippy::expect_used)]

mod support;

use acloud_core::Cloud;
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test(app = support::app)]
async fn only_administrators_manage_addresses_and_each_person_sees_their_own(app: Application) {
    let admin = support::member(&app, "root", true).await;
    let alice = support::member(&app, "alice", false).await;
    let bob = support::member(&app, "bob", false).await;
    let cloud = app.resolve::<Cloud>().await;
    let domain = cloud.mail.add_domain("here.example").await.expect("domain");

    let body = json!({ "domainId": domain.id, "localPart": "alice", "userId": alice.user.id, "kind": "primary" });
    app.post("/admin/mail/addresses")
        .acting_as(&alice)
        .json(body.clone())
        .await
        .assert_forbidden();
    app.get("/admin/mail/addresses")
        .acting_as(&alice)
        .await
        .assert_forbidden();

    let created = app
        .post("/admin/mail/addresses")
        .acting_as(&admin)
        .json(body.clone())
        .await;
    created.assert_status(201);
    assert_eq!(created.json()["address"], "alice@here.example");
    assert_eq!(created.json()["userName"], "alice");
    let again = app
        .post("/admin/mail/addresses")
        .acting_as(&admin)
        .header("Accept", "application/json")
        .json(body)
        .await;
    again.assert_status(422);
    let alias = json!({ "domainId": domain.id, "localPart": "a.k", "userId": alice.user.id, "kind": "alias" });
    let alias = app
        .post("/admin/mail/addresses")
        .acting_as(&admin)
        .json(alias)
        .await;
    alias.assert_status(201);

    let own = app.get("/account").acting_as(&alice).await;
    own.assert_inertia()
        .component("account/Profile")
        .has_count("addresses", 2);
    app.get("/account")
        .acting_as(&bob)
        .await
        .assert_inertia()
        .has_count("addresses", 0);

    let page = app.get("/admin/mail?user=1").acting_as(&admin).await;
    page.assert_inertia()
        .component("admin/Mail")
        .has_count("addresses", 2)
        .equals("focus", 1);
    let listed = app
        .get(format!("/admin/mail/addresses?user={}", bob.user.id))
        .acting_as(&admin)
        .await;
    listed.assert_ok();
    assert_eq!(listed.json().as_array().expect("array").len(), 0);

    let id = alias.json()["id"].as_i64().expect("id");
    app.delete(format!("/admin/mail/addresses/{id}"))
        .acting_as(&alice)
        .await
        .assert_forbidden();
    app.delete(format!("/admin/mail/addresses/{id}"))
        .acting_as(&admin)
        .await
        .assert_no_content();
    app.get("/account")
        .acting_as(&alice)
        .await
        .assert_inertia()
        .has_count("addresses", 1);
}
