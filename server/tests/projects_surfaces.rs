#![expect(dead_code, clippy::expect_used)]

mod support;

use laravel::testing::prelude::*;
use serde_json::{Value, json};

async fn project_with_issue(
    app: &Application,
    who: &app::support::Account,
    key: &str,
    summary: &str,
) -> Value {
    app.post("/projects")
        .acting_as(who)
        .from("/projects")
        .json(json!({"key": key, "name": format!("Project {key}"), "kind": "kanban"}))
        .await
        .assert_created();
    let config = app
        .get(format!("/projects/{key}/config"))
        .acting_as(who)
        .await;
    let task = config.json()["types"]
        .as_array()
        .and_then(|types| types.iter().find(|t| t["name"] == "Task"))
        .and_then(|t| t["id"].as_i64())
        .expect("task type");
    let created = app
        .post(format!("/projects/{key}/issues"))
        .acting_as(who)
        .from("/projects")
        .json(json!({"typeId": task, "summary": summary, "labels": [], "componentIds": [], "versionIds": []}))
        .await;
    created.assert_created();
    created.json()
}

#[laravel::test(app = support::app)]
async fn global_search_finds_issues_only_in_projects_the_user_can_see(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let bob = support::member(&app, "bob", false).await;
    project_with_issue(&app, &alice, "SRCH", "Reindex the zebrafinch catalogue").await;

    let mine = app.get("/search?q=zebrafinch").acting_as(&alice).await;
    mine.assert_ok();
    assert_eq!(mine.json()["issues"][0]["key"], "SRCH-1");
    let theirs = app.get("/search?q=zebrafinch").acting_as(&bob).await;
    theirs.assert_ok();
    assert_eq!(theirs.json()["issues"], json!([]));
}

#[laravel::test(app = support::app)]
async fn today_lists_the_open_issues_assigned_to_the_user(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let issue = project_with_issue(&app, &alice, "TODAY", "Water the plants").await;
    let id = issue["id"].as_i64().expect("id");
    app.patch(format!("/projects/issue/{id}"))
        .acting_as(&alice)
        .from("/projects")
        .json(json!({"assigneeId": alice.user.id}))
        .await
        .assert_ok();

    app.get("/home")
        .acting_as(&alice)
        .await
        .assert_inertia()
        .equals("home.issues.0.key", "TODAY-1")
        .equals("home.issues.0.summary", "Water the plants");
}

#[laravel::test(app = support::app)]
async fn a_whole_group_joins_a_project_and_its_members_gain_access(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let mia = support::member(&app, "mia", false).await;
    let cloud = app.resolve::<acloud_core::Cloud>().await;
    let group = cloud.groups.create("builders").await.expect("group");
    cloud
        .groups
        .set_members(group.id, &[mia.user.id])
        .await
        .expect("members");
    project_with_issue(&app, &alice, "TEAM", "Pour the foundation").await;

    app.get("/projects/TEAM/board")
        .acting_as(&mia)
        .await
        .assert_not_found();
    let found = app
        .get("/projects/TEAM/candidates?q=build")
        .acting_as(&alice)
        .await;
    found.assert_ok();
    assert_eq!(found.json()["groups"][0]["name"], "builders");
    app.put("/projects/TEAM/members")
        .acting_as(&alice)
        .from("/projects")
        .json(json!({"groupId": group.id, "role": "member"}))
        .await
        .assert_ok();

    app.get("/projects/TEAM/board")
        .acting_as(&mia)
        .await
        .assert_ok();
    let after = app
        .get("/projects/TEAM/candidates?q=build")
        .acting_as(&alice)
        .await;
    assert_eq!(after.json()["groups"], json!([]));
    app.get("/projects/TEAM/candidates?q=build")
        .acting_as(&mia)
        .await
        .assert_forbidden();
}

#[laravel::test(app = support::app)]
async fn issues_import_from_csv_and_export_without_formula_injection(app: Application) {
    let alice = support::member(&app, "alice", false).await;
    let bob = support::member(&app, "bob", false).await;
    project_with_issue(&app, &alice, "CSV", "Existing issue").await;
    let file = "Summary,Type,Priority,Labels,Points,Due\n\
                Plan the launch,Story,high,\"alpha beta\",3,2027-01-15\n\
                =HYPERLINK(\"http://evil\"),Task,,,,\n\
                ,Task,,,,\n\
                Broken type,Dragon,,,,\n";

    let imported = app
        .post("/projects/CSV/import")
        .acting_as(&alice)
        .from("/projects")
        .json(json!({"csv": file}))
        .await;
    imported.assert_ok();
    assert_eq!(imported.json()["created"], 2);
    assert_eq!(imported.json()["failed"].as_array().map(Vec::len), Some(2));
    app.post("/projects/CSV/import")
        .acting_as(&bob)
        .from("/projects")
        .json(json!({"csv": file}))
        .await
        .assert_not_found();

    let exported = app
        .get("/projects/export?q=project%20%3D%20CSV")
        .acting_as(&alice)
        .await;
    exported.assert_ok();
    let text = exported.text();
    assert!(text.starts_with("Key,Type,Summary,Status,Priority,Assignee,Labels,Points,Due"));
    assert!(text.contains("Plan the launch"));
    assert!(text.contains("'=HYPERLINK"));
    assert!(!text.contains(",=HYPERLINK"));
}
