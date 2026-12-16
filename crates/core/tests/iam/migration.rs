use acloud_core::Error;
use acloud_core::projects::NewProject;
use acloud_core::projects::model::Role as ProjectRole;
use sqlx::PgPool;

use crate::kit::*;

#[sqlx::test]
async fn project_roles_map_onto_the_same_outcomes_as_before(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let projects = &w.cloud.projects;
    let project = projects
        .create(
            ann,
            &NewProject {
                key: "MIG".into(),
                name: "Mig".into(),
                kind: "kanban".into(),
                color: None,
                lead_id: None,
                description: None,
            },
        )
        .await
        .expect("project");
    let mut ids = Vec::new();
    for (name, role) in [
        ("v", ProjectRole::Viewer),
        ("m", ProjectRole::Member),
        ("a", ProjectRole::Admin),
    ] {
        let id = user(&w, name).await;
        projects
            .set_member(ann, project.id, Some(id), None, role)
            .await
            .expect("member");
        ids.push((id, role));
    }
    let outsider = user(&w, "o").await;
    for (id, role) in ids {
        for needed in [ProjectRole::Viewer, ProjectRole::Member, ProjectRole::Admin] {
            let got = projects.require(id, project.id, needed).await;
            assert_eq!(got.is_ok(), role >= needed, "{role:?} needing {needed:?}");
            if role < needed {
                assert!(matches!(got, Err(Error::Forbidden)));
            }
        }
    }
    assert!(matches!(
        projects
            .require(outsider, project.id, ProjectRole::Viewer)
            .await,
        Err(Error::NotFound)
    ));
}

#[sqlx::test]
async fn wiki_roles_map_onto_the_same_outcomes_as_before(db: PgPool) {
    use acloud_core::wiki::Role;
    let w = world(db);
    let ann = user(&w, "ann").await;
    let space = space(&w, ann, "MAP").await;
    for (name, role) in [("a", Role::View), ("b", Role::Comment), ("c", Role::Edit)] {
        let id = user(&w, name).await;
        grant(&w, ann, space.id, id, role).await;
        for needed in [Role::View, Role::Comment, Role::Edit, Role::Admin] {
            let got = w.cloud.wiki.space_role(space.id, id).await.expect("role");
            assert_eq!(got, role.rank());
            let result = w
                .cloud
                .wiki
                .set_space_grant(id, space.id, &acloud_core::wiki::Grantee::User(id), None)
                .await;
            assert_eq!(result.is_ok(), role >= needed && needed == Role::Admin);
        }
    }
}
