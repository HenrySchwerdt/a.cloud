#![expect(dead_code, clippy::expect_used)]

mod support;

use laravel::testing::prelude::*;

#[laravel::test(app = support::app)]
async fn the_start_page_has_every_part_and_none_for_other_people(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let cloud = app.resolve::<acloud_core::Cloud>().await;
    let root = cloud.files.root(alice.user.id).await.expect("root");
    cloud
        .files
        .create_dir(alice.user.id, root.node.id, "Work")
        .await
        .expect("folder");

    app.get("/home?tz=Europe/Berlin")
        .acting_as(&alice)
        .await
        .assert_ok()
        .assert_inertia()
        .component("home/Home")
        .has("home.events")
        .has("home.waiting")
        .equals("home.startPage", "home")
        .missing("home.notes.0");
}

#[laravel::test(app = support::app)]
async fn administrators_get_the_backup_note_and_members_do_not(app: Application) {
    let admin = support::member(&app, "root", true).await;
    let member = support::member(&app, "alice", false).await;

    app.get("/home")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("home.notes.0.kind", "backup_old")
        .equals("home.notes.0.details.days", "never");
    app.get("/home")
        .acting_as(&member)
        .await
        .assert_inertia()
        .missing("home.notes.0");
}

#[laravel::test(app = support::app)]
async fn the_front_door_follows_the_personal_start_page(app: Application) {
    let alice = support::member(&app, "alice", false).await;

    app.get("/")
        .acting_as(&alice)
        .await
        .assert_redirect_to("/home");
    app.put("/account/start-page")
        .acting_as(&alice)
        .from("/home")
        .json(json!({"page": "files"}))
        .await
        .assert_redirect_back();
    let cloud = app.resolve::<acloud_core::Cloud>().await;
    let alice = app::support::Account::from(
        cloud
            .users
            .credentials(alice.user.id)
            .await
            .expect("reload"),
    );
    app.get("/")
        .acting_as(&alice)
        .await
        .assert_redirect_to("/files");
    app.put("/account/start-page")
        .acting_as(&alice)
        .from("/home")
        .json(json!({"page": "mail"}))
        .await
        .assert_unprocessable();
    app.get("/").await.assert_redirect_to("/login");
}
