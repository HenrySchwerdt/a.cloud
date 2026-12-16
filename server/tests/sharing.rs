#![expect(dead_code, clippy::expect_used)]

mod support;

use acloud_core::Cloud;
use laravel::testing::prelude::*;

#[laravel::test(app = support::app)]
async fn password_protected_links_open_only_after_unlocking(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let cloud = app.resolve::<Cloud>().await;
    let root = cloud.files.root(alice.user.id).await.expect("root");
    let folder = cloud
        .files
        .create_dir(alice.user.id, root.node.id, "Pictures")
        .await
        .expect("folder");

    let created = app
        .post(format!("/files/{}/shares", folder.node.id))
        .acting_as(&alice)
        .json(json!({"grantee": {"kind": "link"}, "role": "viewer", "expiresAt": null, "password": "link-password-1"}))
        .await;
    created.assert_created();
    let url = created.json()["grantee"]["url"]
        .as_str()
        .expect("url")
        .to_owned();
    let token = url.rsplit('/').next().expect("token").to_owned();

    let locked = app.get(format!("/s/{token}")).await;
    locked
        .assert_ok()
        .assert_inertia()
        .component("public/Share")
        .equals("share.needsPassword", true);
    app.get(format!("/s/{token}/folders/{}", folder.node.id))
        .with_cookies_from(&locked)
        .await
        .assert_forbidden();

    app.post(format!("/s/{token}/unlock"))
        .with_cookies_from(&locked)
        .from(&format!("/s/{token}"))
        .form([("password", "wrong password")])
        .await
        .assert_invalid(&["password"]);
    let unlocked = app
        .post(format!("/s/{token}/unlock"))
        .with_cookies_from(&locked)
        .json(json!({"password": "link-password-1"}))
        .await;
    unlocked.assert_redirect_to(format!("/s/{token}"));

    app.get(format!("/s/{token}"))
        .with_cookies_from(&unlocked)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("share.needsPassword", false)
        .has("view.folder");
}

#[laravel::test(app = support::app)]
async fn shares_are_listed_updated_and_removed_by_their_owner_only(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let bob = support::member(&app, "bob", false).await;
    let cloud = app.resolve::<Cloud>().await;
    let root = cloud.files.root(alice.user.id).await.expect("root");
    let folder = cloud
        .files
        .create_dir(alice.user.id, root.node.id, "Team")
        .await
        .expect("folder");

    let created = app
        .post(format!("/files/{}/shares", folder.node.id))
        .acting_as(&alice)
        .json(json!({"grantee": {"kind": "user", "id": bob.user.id}, "role": "editor", "expiresAt": null, "password": null}))
        .await;
    created
        .assert_created()
        .assert_json(json!({"role": "editor"}));
    let id = created.json()["id"].as_i64().expect("id");

    app.get(format!("/files/{}/shares", folder.node.id))
        .acting_as(&alice)
        .await
        .assert_ok()
        .assert_json(json!([{"id": id}]));
    app.delete(format!("/shares/{id}"))
        .acting_as(&bob)
        .header("accept", "application/json")
        .await
        .assert_client_error();
    app.delete(format!("/shares/{id}"))
        .acting_as(&alice)
        .await
        .assert_no_content();
}
