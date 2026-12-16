use acloud_core::iam::{Principal, Resource};
use acloud_core::projects::NewProject;
use acloud_core::projects::model::Role as ProjectRole;
use acloud_core::wiki::{Grantee, NewComment, RestrictionSet, Role};
use sqlx::PgPool;

use crate::kit::*;

const WIKI_ACTIONS: [&str; 5] = [
    "wiki.page.view",
    "wiki.page.comment",
    "wiki.page.edit",
    "wiki.page.restrict",
    "wiki.space.manage",
];

async fn really(w: &World, user: i64, space: i64, page: i64, action: &str) -> bool {
    let wiki = &w.cloud.wiki;
    match action {
        "wiki.page.view" => wiki.page(user, page).await.is_ok(),
        "wiki.page.comment" => wiki
            .add_comment(
                user,
                page,
                &NewComment {
                    parent_id: None,
                    body: "hi".into(),
                    anchor: None,
                },
            )
            .await
            .is_ok(),
        "wiki.page.edit" => wiki
            .publish(user, page, None, Some(doc_with("x")), None, "")
            .await
            .is_ok(),
        "wiki.page.restrict" => wiki
            .set_restrictions(user, page, &RestrictionSet::default())
            .await
            .is_ok(),
        _ => wiki
            .set_space_grant(user, space, &Grantee::User(user), None)
            .await
            .is_ok(),
    }
}

#[sqlx::test]
async fn the_explanation_matches_what_each_operation_really_does(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let space = space(&w, ann, "X").await;
    let page = published(&w, ann, space.id, None, "P", "p").await;
    let mut people = vec![("ann", ann)];
    for (name, role) in [
        ("vic", Role::View),
        ("cora", Role::Comment),
        ("ed", Role::Edit),
        ("ada", Role::Admin),
    ] {
        let id = user(&w, name).await;
        grant(&w, ann, space.id, id, role).await;
        people.push((name, id));
    }
    people.push(("stranger", user(&w, "stranger").await));
    let deny = crate::deny("No comments on X", &["wiki.page.comment"]);
    crate::rule(
        &w.cloud,
        root,
        &crate::scoped(deny, Resource::space(space.id)),
    )
    .await;
    for (name, id) in people {
        for action in WIKI_ACTIONS {
            let explained = w
                .cloud
                .iam
                .explain(root, id, action, Resource::page(page))
                .await
                .expect("explain");
            let done = really(&w, id, space.id, page, action).await;
            assert_eq!(explained.decision.allowed, done, "{name} {action}");
        }
    }
}

#[sqlx::test]
async fn who_can_lists_exactly_the_people_the_real_checks_let_through(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let cy = user(&w, "cy").await;
    let space = space(&w, ann, "Y").await;
    grant(&w, ann, space.id, ben, Role::Edit).await;
    grant(&w, ann, space.id, cy, Role::View).await;
    let team = group(&w, "core", &[cy]).await;
    let allow = crate::allow("core edits", &["wiki.page.edit"], Principal::Group(team));
    crate::rule(
        &w.cloud,
        root,
        &crate::scoped(allow, Resource::space(space.id)),
    )
    .await;
    let page = published(&w, ann, space.id, None, "P", "p").await;
    let found = w
        .cloud
        .iam
        .who_can(root, "wiki.page.edit", Resource::page(page))
        .await
        .expect("who");
    let mut names: Vec<&str> = found.iter().map(|f| f.person.username.as_str()).collect();
    names.sort_unstable();
    assert_eq!(names, ["ann", "ben", "cy"]);
    let cy_entry = found.iter().find(|f| f.person.id == cy).expect("cy");
    assert!(cy_entry.decision.steps.iter().any(|s| s.rule.is_some()));
    assert!(
        w.cloud
            .wiki
            .publish(cy, page, None, Some(doc_with("z")), None, "")
            .await
            .is_ok()
    );
}

#[sqlx::test]
async fn what_can_shows_roles_and_the_actions_a_rule_took_away(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let space = space(&w, ann, "Z").await;
    grant(&w, ann, space.id, ben, Role::Edit).await;
    let project = w
        .cloud
        .projects
        .create(
            ann,
            &NewProject {
                key: "PZ".into(),
                name: "Project Z".into(),
                kind: "kanban".into(),
                color: None,
                lead_id: None,
                description: None,
            },
        )
        .await
        .expect("project");
    w.cloud
        .projects
        .set_member(ann, project.id, Some(ben), None, ProjectRole::Viewer)
        .await
        .expect("member");
    let found = w.cloud.iam.what_can(root, ben).await.expect("what");
    let in_space = found
        .holdings
        .iter()
        .find(|h| h.resource == Resource::space(space.id))
        .expect("space");
    assert_eq!(in_space.role, "edit");
    assert!(in_space.denied.contains(&"wiki.page.restrict".to_owned()));
    assert!(in_space.allowed.contains(&"wiki.page.edit".to_owned()));
    let in_project = found
        .holdings
        .iter()
        .find(|h| h.resource == Resource::project(project.id))
        .expect("project");
    assert_eq!(in_project.role, "viewer");
    assert_eq!(in_project.allowed, ["projects.project.view"]);
}
