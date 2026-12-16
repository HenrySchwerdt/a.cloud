#![expect(dead_code, clippy::expect_used)]

mod support;

use acloud_core::Cloud;
use laravel::testing::prelude::*;

#[laravel::test(app = support::app)]
async fn only_administrators_reach_the_iam_dashboard_data(app: Application) {
    let admin = support::member(&app, "root", true).await;
    let member = support::member(&app, "mia", false).await;

    for path in ["/admin/iam/catalogue", "/admin/iam/rules"] {
        app.get(path).acting_as(&member).await.assert_forbidden();
        app.get(path).acting_as(&admin).await.assert_ok();
    }
    app.get("/admin/iam/catalogue")
        .acting_as(&admin)
        .await
        .assert_json(json!({"apps": [{"app": "site"}, {"app": "wiki"}, {"app": "projects"}]}));
}

#[laravel::test(app = support::app)]
async fn rules_are_created_checked_explained_and_deleted_over_http(app: Application) {
    let admin = support::member(&app, "root", true).await;
    let member = support::member(&app, "mia", false).await;
    let cloud = app.resolve::<Cloud>().await;

    let listed = app.get("/admin/iam/rules").acting_as(&admin).await;
    listed.assert_ok().assert_json(
        json!([{"name": "Only space admins may restrict pages", "builtIn": true, "enabled": true}]),
    );

    let created = app
        .post("/admin/iam/rules")
        .acting_as(&admin)
        .json(json!({
            "name": "External sharing off",
            "description": "",
            "effect": "deny",
            "actions": ["files.share.link"],
            "principal": null,
            "scope": null,
            "condition": "always",
            "conditionRole": null,
            "enabled": true
        }))
        .await;
    created
        .assert_ok()
        .assert_json(json!({"name": "External sharing off", "builtIn": false}));

    let check = json!({
        "userId": member.user.id,
        "action": "files.share.link",
        "resource": {"kind": "system", "id": 0}
    });
    app.post("/admin/iam/check")
        .acting_as(&member)
        .json(check.clone())
        .await
        .assert_forbidden();
    app.post("/admin/iam/check")
        .acting_as(&admin)
        .json(check)
        .await
        .assert_ok()
        .assert_json(json!({"decision": {"allowed": false, "hidden": false}}));
    app.get(format!("/admin/iam/users/{}/access", member.user.id))
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_json(json!({"holdings": [{"role": "user", "denied": ["files.share.link"]}]}));

    let rules = cloud.iam.list_rules(admin.user.id).await.expect("rules");
    let made = rules.iter().find(|r| r.builtin.is_none()).expect("made");
    app.delete(format!("/admin/iam/rules/{}", made.id))
        .acting_as(&member)
        .await
        .assert_forbidden();
    app.delete(format!("/admin/iam/rules/{}", made.id))
        .acting_as(&admin)
        .from("/admin/iam")
        .await
        .assert_redirect_back();
}
