#![expect(dead_code, clippy::expect_used)]

#[path = "it/common.rs"]
mod common;

use acloud_core::Error;
use acloud_core::projects::model::{IssueDetail, IssuePatch, NewIssue, Project, Role};
use acloud_core::projects::{ConfigChange, MoveTo, NewProject, Search, SprintStart};
use common::*;
use serde_json::json;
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

async fn issue_of(
    w: &World,
    user: i64,
    project: &Project,
    summary: &str,
    type_name: &str,
    parent: Option<i64>,
) -> IssueDetail {
    let config = w
        .cloud
        .projects
        .config(user, project.id)
        .await
        .expect("config");
    let kind = config
        .types
        .iter()
        .find(|t| t.name == type_name)
        .expect("type")
        .id;
    w.cloud
        .projects
        .create_issue(
            user,
            project.id,
            &NewIssue {
                type_id: kind,
                summary: summary.to_owned(),
                parent_id: parent,
                ..NewIssue::default()
            },
        )
        .await
        .expect("issue")
}

async fn found(w: &World, user: i64, query: &str) -> Result<Vec<String>, Error> {
    let page = w
        .cloud
        .projects
        .search(
            user,
            &Search {
                query,
                offset: 0,
                limit: 100,
            },
        )
        .await?;
    Ok(page.issues.into_iter().map(|i| i.key).collect())
}

fn text(body: &str) -> serde_json::Value {
    json!({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":body}]}]})
}

#[sqlx::test]
async fn sprints_start_once_and_completing_moves_open_issues_on(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let web = project(&w, anna, "WEB", "scrum").await;
    let one = issue_of(&w, anna, &web, "one", "Task", None).await;
    let two = issue_of(&w, anna, &web, "two", "Task", None).await;
    let first = w
        .cloud
        .projects
        .create_sprint(anna, web.id, None)
        .await
        .unwrap();
    let second = w
        .cloud
        .projects
        .create_sprint(anna, web.id, Some("Next"))
        .await
        .unwrap();
    assert_eq!(first.name, "WEB Sprint 1");
    for id in [one.issue.id, two.issue.id] {
        w.cloud
            .projects
            .move_issue(
                anna,
                id,
                &MoveTo {
                    sprint_id: Some(Some(first.id)),
                    ..MoveTo::default()
                },
            )
            .await
            .unwrap();
    }
    w.cloud
        .projects
        .update_issue(
            anna,
            one.issue.id,
            &IssuePatch {
                points: Some(Some(5.0)),
                ..IssuePatch::default()
            },
        )
        .await
        .unwrap();
    let start = SprintStart {
        name: None,
        goal: "ship".to_owned(),
        starts_at: 1_000_000,
        ends_at: 1_000_000 + 14 * 86_400,
    };
    let started = w
        .cloud
        .projects
        .start_sprint(anna, first.id, &start)
        .await
        .unwrap();
    assert_eq!(
        (started.state.as_str(), started.committed_points),
        ("active", Some(5.0))
    );
    assert!(matches!(
        w.cloud.projects.start_sprint(anna, second.id, &start).await,
        Err(Error::Invalid { .. })
    ));
    let board = w.cloud.projects.board(anna, web.id).await.unwrap();
    assert_eq!(board.issues.len(), 2);
    let done = w
        .cloud
        .projects
        .config(anna, web.id)
        .await
        .unwrap()
        .statuses
        .iter()
        .find(|s| s.name == "Done")
        .unwrap()
        .id;
    w.cloud
        .projects
        .transition(anna, one.issue.id, done)
        .await
        .unwrap();
    let closed = w
        .cloud
        .projects
        .complete_sprint(anna, first.id, Some(second.id))
        .await
        .unwrap();
    assert_eq!(
        (closed.state.as_str(), closed.completed_points),
        ("closed", Some(5.0))
    );
    let moved = w.cloud.projects.issue(anna, two.issue.id).await.unwrap();
    assert_eq!(moved.issue.sprint_id, Some(second.id));
    let kept = w.cloud.projects.issue(anna, one.issue.id).await.unwrap();
    assert_eq!(kept.issue.sprint_id, Some(first.id));
    let report = w
        .cloud
        .projects
        .report(anna, web.id, Some(first.id), 30)
        .await
        .unwrap();
    assert_eq!(report.velocity.len(), 1);
    assert!((report.velocity[0].completed - 5.0).abs() < f64::EPSILON);
    assert!(!report.burndown.is_empty());
    assert_eq!(report.flow.len(), 30);
}

#[sqlx::test]
async fn changes_are_logged_comments_mention_and_watchers_are_notified(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let ben = user(&w, "ben").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    w.cloud
        .projects
        .set_member(anna, web.id, Some(ben), None, Role::Member)
        .await
        .unwrap();
    let one = issue_of(&w, anna, &web, "one", "Bug", None).await;
    let patch = IssuePatch {
        summary: Some("renamed".to_owned()),
        priority: Some(5),
        assignee_id: Some(Some(ben)),
        labels: Some(vec!["ui".to_owned(), "UI".to_owned(), "api".to_owned()]),
        due_date: Some(Some("2027-01-31".to_owned())),
        ..IssuePatch::default()
    };
    let updated = w
        .cloud
        .projects
        .update_issue(anna, one.issue.id, &patch)
        .await
        .unwrap();
    assert_eq!(updated.issue.labels, vec!["ui", "api"]);
    let fields: Vec<_> = updated.activity.iter().map(|a| a.field.as_str()).collect();
    for expected in ["summary", "priority", "assignee", "labels", "dueDate"] {
        assert!(fields.contains(&expected), "{expected}");
    }
    let summary = updated
        .activity
        .iter()
        .find(|a| a.field == "summary")
        .unwrap();
    assert_eq!(
        (summary.old_value.as_deref(), summary.new_value.as_deref()),
        (Some("one"), Some("renamed"))
    );
    let notices = w.cloud.projects.notices(ben).await.unwrap();
    assert_eq!(
        notices.iter().map(|n| n.kind.as_str()).collect::<Vec<_>>(),
        vec!["assigned"]
    );
    w.cloud
        .projects
        .add_comment(anna, one.issue.id, &text("please look @ben"))
        .await
        .unwrap();
    let kinds: Vec<_> = w
        .cloud
        .projects
        .notices(ben)
        .await
        .unwrap()
        .into_iter()
        .map(|n| n.kind)
        .collect();
    assert!(kinds.contains(&"mentioned".to_owned()));
    assert_eq!(w.cloud.projects.unread(ben).await.unwrap(), 2);
    w.cloud.projects.read_notices(ben, None).await.unwrap();
    assert_eq!(w.cloud.projects.unread(ben).await.unwrap(), 0);
    assert!(w.cloud.projects.notices(anna).await.unwrap().is_empty());
    let work = w.cloud.projects.work(ben).await.unwrap();
    assert_eq!(work.assigned.len(), 1);
    assert!(matches!(
        w.cloud
            .projects
            .update_issue(
                anna,
                one.issue.id,
                &IssuePatch {
                    priority: Some(9),
                    ..IssuePatch::default()
                }
            )
            .await,
        Err(Error::Invalid { .. })
    ));
    assert!(matches!(
        w.cloud
            .projects
            .update_issue(
                anna,
                one.issue.id,
                &IssuePatch {
                    assignee_id: Some(Some(999)),
                    ..IssuePatch::default()
                }
            )
            .await,
        Err(Error::Invalid { .. })
    ));
}

#[sqlx::test]
async fn hierarchy_links_and_attachments_follow_the_rules(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let ben = user(&w, "ben").await;
    let web = project(&w, anna, "WEB", "scrum").await;
    let epic = issue_of(&w, anna, &web, "epic", "Epic", None).await;
    let story = issue_of(&w, anna, &web, "story", "Story", Some(epic.issue.id)).await;
    let sub = issue_of(&w, anna, &web, "sub", "Subtask", Some(story.issue.id)).await;
    assert_eq!(sub.issue.parent_key.as_deref(), Some("WEB-2"));
    let config = w.cloud.projects.config(anna, web.id).await.unwrap();
    let task = config.types.iter().find(|t| t.name == "Task").unwrap().id;
    let bad = w
        .cloud
        .projects
        .create_issue(
            anna,
            web.id,
            &NewIssue {
                type_id: task,
                summary: "x".to_owned(),
                parent_id: Some(sub.issue.id),
                ..NewIssue::default()
            },
        )
        .await;
    assert!(matches!(bad, Err(Error::Invalid { .. })));
    w.cloud
        .projects
        .add_link(anna, story.issue.id, "web-1", "blocks")
        .await
        .unwrap();
    let detail = w.cloud.projects.issue(anna, story.issue.id).await.unwrap();
    assert_eq!(
        (
            detail.links.len(),
            detail.links[0].outward,
            detail.links[0].other.as_str()
        ),
        (1, true, "WEB-1")
    );
    let inbound = w.cloud.projects.issue(anna, epic.issue.id).await.unwrap();
    assert!(!inbound.links[0].outward);
    assert_eq!(detail.subtasks.len(), 1);
    let root = root_id(&w, anna).await;
    let secret = file(&w, anna, root, "plan.txt", "secret").await;
    w.cloud
        .projects
        .set_member(anna, web.id, Some(ben), None, Role::Member)
        .await
        .unwrap();
    assert!(
        w.cloud
            .projects
            .attach_file(ben, story.issue.id, secret.node.id)
            .await
            .is_err()
    );
    w.cloud
        .projects
        .attach_file(anna, story.issue.id, secret.node.id)
        .await
        .unwrap();
    let seen_by_ben = w.cloud.projects.issue(ben, story.issue.id).await.unwrap();
    assert!(!seen_by_ben.attachments[0].accessible);
    assert_eq!(seen_by_ben.attachments[0].name, None);
    let seen_by_anna = w.cloud.projects.issue(anna, story.issue.id).await.unwrap();
    assert_eq!(
        seen_by_anna.attachments[0].name.as_deref(),
        Some("plan.txt")
    );
    share_with(
        &w,
        anna,
        secret.node.id,
        ben,
        acloud_core::files::Permissions::VIEWER,
    )
    .await;
    assert!(
        w.cloud
            .projects
            .issue(ben, story.issue.id)
            .await
            .unwrap()
            .attachments[0]
            .accessible
    );
}

#[sqlx::test]
async fn the_query_language_filters_sorts_and_is_not_an_injection_path(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let ben = user(&w, "ben").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    let ops = project(&w, anna, "OPS", "kanban").await;
    w.cloud
        .projects
        .set_member(anna, web.id, Some(ben), None, Role::Member)
        .await
        .unwrap();
    let a = issue_of(&w, anna, &web, "login page broken", "Bug", None).await;
    let b = issue_of(&w, anna, &web, "write docs", "Task", None).await;
    let c = issue_of(&w, anna, &ops, "rotate keys", "Task", None).await;
    w.cloud
        .projects
        .update_issue(
            anna,
            a.issue.id,
            &IssuePatch {
                assignee_id: Some(Some(ben)),
                priority: Some(5),
                labels: Some(vec!["ui".to_owned()]),
                due_date: Some(Some("2020-01-01".to_owned())),
                ..IssuePatch::default()
            },
        )
        .await
        .unwrap();
    let done = w
        .cloud
        .projects
        .config(anna, web.id)
        .await
        .unwrap()
        .statuses
        .iter()
        .find(|s| s.name == "Done")
        .unwrap()
        .id;
    w.cloud
        .projects
        .transition(anna, b.issue.id, done)
        .await
        .unwrap();
    assert_eq!(
        found(
            &w,
            ben,
            "project = WEB AND status != Done AND assignee = currentUser() ORDER BY priority DESC"
        )
        .await
        .unwrap(),
        vec!["WEB-1"]
    );
    assert_eq!(
        found(&w, anna, "project = OPS").await.unwrap(),
        vec!["OPS-1"]
    );
    assert_eq!(
        found(&w, anna, "statusCategory = done").await.unwrap(),
        vec!["WEB-2"]
    );
    assert_eq!(
        found(&w, anna, "labels = ui or key = OPS-1 order by key asc")
            .await
            .unwrap(),
        vec!["OPS-1", "WEB-1"]
    );
    assert_eq!(
        found(&w, anna, "text ~ 'LOGIN' AND due < 2021-01-01")
            .await
            .unwrap(),
        vec!["WEB-1"]
    );
    assert_eq!(
        found(
            &w,
            anna,
            "assignee is empty and project in (WEB) and type not in (Bug)"
        )
        .await
        .unwrap(),
        vec!["WEB-2"]
    );
    assert_eq!(
        found(&w, anna, "priority >= high").await.unwrap(),
        vec!["WEB-1"]
    );
    assert_eq!(
        found(&w, anna, "updated > -1d AND created >= startOfDay()")
            .await
            .unwrap()
            .len(),
        3
    );
    assert!(found(&w, ben, "project = OPS").await.unwrap().is_empty());
    let _ = c;
    for hostile in [
        "summary ~ \"'; DROP TABLE issues; --\"",
        "labels = \"x') OR 1=1 --\"",
        "status in ('a', 'b\\') OR (1=1')",
        "assignee = \"\\\" OR 1=1 --\"",
        "key = \"WEB-1' OR '1'='1\"",
        "text ~ '%_\\\\'",
    ] {
        let result = found(&w, ben, hostile).await;
        assert!(
            result.as_ref().map_or(true, Vec::is_empty),
            "{hostile}: {result:?}"
        );
    }
    for broken in [
        "1=1; DROP TABLE issues",
        "project = WEB) OR (1=1",
        "UNION SELECT * FROM users",
        "status = Done garbage",
        "foo = bar",
        "created > yesterday",
    ] {
        assert!(
            matches!(
                found(&w, ben, broken).await,
                Err(Error::Invalid { field: "query", .. })
            ),
            "{broken}"
        );
    }
    assert!(matches!(
        found(&w, ben, &format!("summary ~ {}", "a".repeat(5000))).await,
        Err(Error::Invalid { .. })
    ));
    let alive: i64 = sqlx::query_scalar("SELECT count(*) FROM issues")
        .fetch_one(&w.db)
        .await
        .unwrap();
    assert_eq!(alive, 3);
    let capped = w
        .cloud
        .projects
        .search(
            anna,
            &Search {
                query: "",
                offset: 0,
                limit: 100_000,
            },
        )
        .await
        .unwrap();
    assert_eq!(capped.total, 3);
}

#[sqlx::test]
async fn saved_filters_can_be_shared_with_people_and_run(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let ben = user(&w, "ben").await;
    let filter = w
        .cloud
        .projects
        .save_filter(
            anna,
            None,
            "Open bugs",
            "type = Bug AND statusCategory != done",
        )
        .await
        .unwrap();
    assert!(w.cloud.projects.filters(ben).await.unwrap().is_empty());
    w.cloud
        .projects
        .share_filter(anna, filter.id, Some(ben), None)
        .await
        .unwrap();
    let seen = w.cloud.projects.filters(ben).await.unwrap();
    assert_eq!(
        (seen.len(), seen[0].mine, seen[0].owner_name.as_str()),
        (1, false, "anna")
    );
    assert!(
        w.cloud
            .projects
            .save_filter(ben, Some(filter.id), "mine now", "type = Bug")
            .await
            .is_err()
    );
    assert!(
        w.cloud
            .projects
            .delete_filter(ben, filter.id)
            .await
            .is_err()
    );
    assert!(matches!(
        w.cloud
            .projects
            .save_filter(anna, None, "bad", "status ==")
            .await,
        Err(Error::Invalid { .. })
    ));
    w.cloud
        .projects
        .delete_filter(anna, filter.id)
        .await
        .unwrap();
    assert!(w.cloud.projects.filters(ben).await.unwrap().is_empty());
}

#[sqlx::test]
async fn custom_fields_stay_typed_and_configuration_needs_an_administrator(db: PgPool) {
    let w = world(db);
    let anna = user(&w, "anna").await;
    let ben = user(&w, "ben").await;
    let web = project(&w, anna, "WEB", "kanban").await;
    w.cloud
        .projects
        .set_member(anna, web.id, Some(ben), None, Role::Member)
        .await
        .unwrap();
    let add = ConfigChange::AddField {
        name: "Effort".to_owned(),
        kind: "number".to_owned(),
        options: vec![],
    };
    assert!(matches!(
        w.cloud.projects.change_config(ben, web.id, &add).await,
        Err(Error::Forbidden)
    ));
    let config = w
        .cloud
        .projects
        .change_config(anna, web.id, &add)
        .await
        .unwrap();
    let field = config.fields[0].id.to_string();
    let one = issue_of(&w, ben, &web, "one", "Task", None).await;
    let good = IssuePatch {
        values: Some([(field.clone(), Some(json!(3)))].into()),
        ..IssuePatch::default()
    };
    assert_eq!(
        w.cloud
            .projects
            .update_issue(ben, one.issue.id, &good)
            .await
            .unwrap()
            .values[&field],
        json!(3)
    );
    let bad = IssuePatch {
        values: Some([(field, Some(json!("many")))].into()),
        ..IssuePatch::default()
    };
    assert!(matches!(
        w.cloud.projects.update_issue(ben, one.issue.id, &bad).await,
        Err(Error::Invalid { .. })
    ));
    let wip = ConfigChange::SetColumns {
        columns: vec![acloud_core::projects::ColumnInput {
            name: "Only".to_owned(),
            wip_limit: Some(2),
            status_ids: vec![],
        }],
    };
    assert!(matches!(
        w.cloud.projects.change_config(anna, web.id, &wip).await,
        Err(Error::Invalid { .. })
    ));
}

#[sqlx::test]
async fn due_reminders_reach_assignees_once_and_skip_far_dates(db: PgPool) {
    let w = world(db);
    let owner = user(&w, "reminder-owner").await;
    let p = project(&w, owner, "REM", "kanban").await;
    let due = issue_of(&w, owner, &p, "Pay the invoice", "Task", None).await;
    let far = issue_of(&w, owner, &p, "Far away", "Task", None).await;
    for (id, date) in [(due.issue.id, "2000-01-01"), (far.issue.id, "2999-01-01")] {
        let patch = IssuePatch {
            assignee_id: Some(Some(owner)),
            due_date: Some(Some(date.to_owned())),
            ..IssuePatch::default()
        };
        w.cloud
            .projects
            .update_issue(owner, id, &patch)
            .await
            .expect("patch");
    }
    assert_eq!(w.cloud.projects.remind_due().await.expect("first"), 1);
    assert_eq!(w.cloud.projects.remind_due().await.expect("second"), 0);
    let notices = w.cloud.projects.notices(owner).await.expect("notices");
    assert!(
        notices
            .iter()
            .any(|n| n.kind == "due" && n.issue_key == due.issue.key)
    );
}
