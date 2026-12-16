#![expect(dead_code, clippy::expect_used)]

#[path = "it/common.rs"]
mod common;

use acloud_core::Error;
use acloud_core::projects::model::{IssueDetail, IssuePatch, NewIssue, Project, Role};
use acloud_core::projects::{MoveTo, NewProject};
use common::*;
use sqlx::PgPool;

async fn project(w: &World, owner: i64, key: &str, kind: &str) -> Project {
    w.cloud
        .projects
        .create(
            owner,
            &NewProject {
                key: key.to_owned(),
                name: format!("Project {key}"),
                kind: kind.to_owned(),
                color: None,
                lead_id: None,
                description: None,
            },
        )
        .await
        .expect("project")
}

async fn type_id(w: &World, owner: i64, project: i64, name: &str) -> i64 {
    let config = w
        .cloud
        .projects
        .config(owner, project)
        .await
        .expect("config");
    config
        .types
        .iter()
        .find(|t| t.name == name)
        .expect("type")
        .id
}

async fn issue(w: &World, user: i64, project: &Project, summary: &str) -> IssueDetail {
    let task = type_id(w, user, project.id, "Task").await;
    w.cloud
        .projects
        .create_issue(
            user,
            project.id,
            &NewIssue {
                type_id: task,
                summary: summary.to_owned(),
                ..NewIssue::default()
            },
        )
        .await
        .expect("issue")
}

async fn status(w: &World, user: i64, project: i64, name: &str) -> i64 {
    let config = w
        .cloud
        .projects
        .config(user, project)
        .await
        .expect("config");
    config
        .statuses
        .iter()
        .find(|s| s.name == name)
        .expect("status")
        .id
}

async fn invite(w: &World, admin: i64, project: i64, user: i64, role: Role) {
    w.cloud
        .projects
        .set_member(admin, project, Some(user), None, role)
        .await
        .expect("member");
}

#[sqlx::test]
async fn issue_keys_count_up_per_project_and_stay_unique_under_concurrency(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    let ops = project(&w, anna, "OPS", "kanban").await;
    let first = issue(&w, anna, &web, "first").await;
    assert_eq!(first.issue.key, "WEB-1");
    assert_eq!(issue(&w, anna, &ops, "other").await.issue.key, "OPS-1");
    let task = type_id(&w, anna, web.id, "Task").await;
    let mut jobs = Vec::new();
    for n in 0..16 {
        let cloud = w.cloud.clone();
        let id = web.id;
        jobs.push(tokio::spawn(async move {
            cloud
                .projects
                .create_issue(
                    anna,
                    id,
                    &NewIssue {
                        type_id: task,
                        summary: format!("parallel {n}"),
                        ..NewIssue::default()
                    },
                )
                .await
                .expect("parallel")
                .issue
                .number
        }));
    }
    let mut numbers = Vec::new();
    for job in jobs {
        numbers.push(job.await.unwrap());
    }
    numbers.sort_unstable();
    assert_eq!(numbers, (2..18).collect::<Vec<i64>>());
}

#[sqlx::test]
async fn project_keys_are_validated_and_unique(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    project(&w, anna, "WEB", "scrum").await;
    for key in ["web", "W", "1AB", "TOOLONGKEY12", "A-B"] {
        let result = w
            .cloud
            .projects
            .create(
                anna,
                &NewProject {
                    key: key.to_owned(),
                    name: "x".to_owned(),
                    kind: "scrum".to_owned(),
                    color: None,
                    lead_id: None,
                    description: None,
                },
            )
            .await;
        if key == "web" {
            assert!(matches!(result, Err(Error::AlreadyExists(_))), "{key}");
        } else {
            assert!(matches!(result, Err(Error::Invalid { .. })), "{key}");
        }
    }
}

#[sqlx::test]
async fn people_outside_a_project_cannot_see_it_or_its_keys(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let ben = user(&w, "ben").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    let secret = issue(&w, anna, &web, "secret plan").await;
    assert!(matches!(
        w.cloud.projects.issue(ben, secret.issue.id).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        w.cloud.projects.project(ben, web.id).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        w.cloud.projects.issue_by_key(ben, "WEB-1").await,
        Err(Error::NotFound)
    ));
    assert!(
        w.cloud
            .projects
            .directory(ben, "", false)
            .await
            .unwrap()
            .is_empty()
    );
    assert!(
        w.cloud
            .projects
            .quick_search(ben, "secret", 5)
            .await
            .unwrap()
            .is_empty()
    );
    assert!(
        w.cloud
            .projects
            .quick_search(ben, "WEB-1", 5)
            .await
            .unwrap()
            .is_empty()
    );
    let found = w
        .cloud
        .projects
        .search(
            ben,
            &acloud_core::projects::Search {
                query: "text ~ secret",
                offset: 0,
                limit: 50,
            },
        )
        .await
        .unwrap();
    assert_eq!((found.total, found.issues.len()), (0, 0));
    assert!(matches!(
        w.cloud.projects.board(ben, web.id).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        w.cloud.projects.report(ben, web.id, None, 30).await,
        Err(Error::NotFound)
    ));
    let own = project(&w, ben, "BEN", "kanban").await;
    let mine = issue(&w, ben, &own, "mine").await;
    let link = w
        .cloud
        .projects
        .add_link(ben, mine.issue.id, "WEB-1", "relates")
        .await;
    assert!(matches!(link, Err(Error::Invalid { .. })));
    w.cloud
        .projects
        .add_link(anna, secret.issue.id, "BEN-1", "relates")
        .await
        .unwrap_err();
}

#[sqlx::test]
async fn roles_decide_who_may_edit_and_groups_grant_access(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let vera = user(&w, "vera").await;
    let mia = user(&w, "mia").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    let one = issue(&w, anna, &web, "one").await;
    invite(&w, anna, web.id, vera, Role::Viewer).await;
    assert!(w.cloud.projects.issue(vera, one.issue.id).await.is_ok());
    let patch = IssuePatch {
        summary: Some("changed".to_owned()),
        ..IssuePatch::default()
    };
    assert!(matches!(
        w.cloud
            .projects
            .update_issue(vera, one.issue.id, &patch)
            .await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(w.cloud.projects.add_comment(vera, one.issue.id, &serde_json::json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"hi"}]}]})).await, Err(Error::Forbidden)));
    assert!(matches!(
        w.cloud
            .projects
            .create_issue(
                vera,
                web.id,
                &NewIssue {
                    type_id: one.issue.type_id,
                    summary: "x".to_owned(),
                    ..NewIssue::default()
                }
            )
            .await,
        Err(Error::Forbidden)
    ));
    let group = w.cloud.groups.create("builders").await.unwrap();
    w.cloud.groups.set_members(group.id, &[mia]).await.unwrap();
    assert!(w.cloud.projects.issue(mia, one.issue.id).await.is_err());
    w.cloud
        .projects
        .set_member(anna, web.id, None, Some(group.id), Role::Member)
        .await
        .unwrap();
    assert!(
        w.cloud
            .projects
            .update_issue(mia, one.issue.id, &patch)
            .await
            .is_ok()
    );
    assert!(matches!(
        w.cloud
            .projects
            .set_member(mia, web.id, Some(vera), None, Role::Admin)
            .await,
        Err(Error::Forbidden)
    ));
    let last = w.cloud.projects.members(anna, web.id).await.unwrap();
    let admin_row = last.iter().find(|m| m.user_id == Some(anna)).unwrap().id;
    assert!(matches!(
        w.cloud
            .projects
            .remove_member(anna, web.id, admin_row)
            .await,
        Err(Error::Invalid { .. })
    ));
}

#[sqlx::test]
async fn the_workflow_allows_only_configured_transitions_and_sets_the_resolution(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    let one = issue(&w, anna, &web, "one").await;
    let done = status(&w, anna, web.id, "Done").await;
    let todo = status(&w, anna, web.id, "To Do").await;
    let config = w.cloud.projects.config(anna, web.id).await.unwrap();
    for transition in config.transitions.iter().filter(|t| t.to_status_id == done) {
        w.cloud
            .projects
            .change_config(
                anna,
                web.id,
                &acloud_core::projects::ConfigChange::RemoveTransition { id: transition.id },
            )
            .await
            .unwrap();
    }
    let refused = w.cloud.projects.transition(anna, one.issue.id, done).await;
    assert!(matches!(
        refused,
        Err(Error::Invalid {
            field: "status",
            ..
        })
    ));
    w.cloud
        .projects
        .change_config(
            anna,
            web.id,
            &acloud_core::projects::ConfigChange::AddTransition {
                name: "Finish".to_owned(),
                from_status_id: Some(todo),
                to_status_id: done,
            },
        )
        .await
        .unwrap();
    let finished = w
        .cloud
        .projects
        .transition(anna, one.issue.id, done)
        .await
        .unwrap();
    assert_eq!(finished.resolution.as_deref(), Some("Done"));
    assert!(finished.issue.resolved);
    let log: Vec<_> = finished.activity.iter().map(|a| a.field.as_str()).collect();
    assert!(log.contains(&"status") && log.contains(&"resolution"));
    let reopened = w
        .cloud
        .projects
        .transition(anna, one.issue.id, todo)
        .await
        .unwrap();
    assert_eq!(reopened.resolution, None);
    assert!(!reopened.issue.resolved);
}

#[sqlx::test]
async fn ranking_places_issues_between_neighbours_and_survives_concurrent_moves(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    let mut ids = Vec::new();
    for n in 0..6 {
        ids.push(issue(&w, anna, &web, &format!("i{n}")).await.issue.id);
    }
    w.cloud
        .projects
        .move_issue(
            anna,
            ids[5],
            &MoveTo {
                before_id: Some(ids[0]),
                ..MoveTo::default()
            },
        )
        .await
        .unwrap();
    w.cloud
        .projects
        .move_issue(
            anna,
            ids[0],
            &MoveTo {
                after_id: Some(ids[3]),
                before_id: Some(ids[4]),
                ..MoveTo::default()
            },
        )
        .await
        .unwrap();
    let order = |page: acloud_core::projects::Page| {
        page.issues.into_iter().map(|i| i.id).collect::<Vec<_>>()
    };
    let page = w
        .cloud
        .projects
        .search(
            anna,
            &acloud_core::projects::Search {
                query: "project = WEB ORDER BY rank ASC",
                offset: 0,
                limit: 50,
            },
        )
        .await
        .unwrap();
    assert_eq!(
        order(page),
        vec![ids[5], ids[1], ids[2], ids[3], ids[0], ids[4]]
    );
    let mut jobs = Vec::new();
    for _ in 0..8 {
        let cloud = w.cloud.clone();
        let (moved, after) = (ids[1], ids[2]);
        jobs.push(tokio::spawn(async move {
            cloud
                .projects
                .move_issue(
                    anna,
                    moved,
                    &MoveTo {
                        after_id: Some(after),
                        ..MoveTo::default()
                    },
                )
                .await
                .is_ok()
        }));
    }
    for job in jobs {
        assert!(job.await.unwrap());
    }
    let page = w
        .cloud
        .projects
        .search(
            anna,
            &acloud_core::projects::Search {
                query: "project = WEB ORDER BY rank ASC",
                offset: 0,
                limit: 50,
            },
        )
        .await
        .unwrap();
    let ranks: Vec<_> = page.issues.iter().map(|i| i.rank.clone()).collect();
    let mut sorted = ranks.clone();
    sorted.sort();
    assert_eq!(ranks, sorted);
    let ids_after: Vec<_> = page.issues.iter().map(|i| i.id).collect();
    let pos = |id: i64| ids_after.iter().position(|x| *x == id).unwrap();
    assert_eq!(pos(ids[1]), pos(ids[2]) + 1);
}
