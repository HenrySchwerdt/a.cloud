use acloud_core::calendar::EventFields;
use acloud_core::calls::NewRoom;
use acloud_core::collections::{Kind, Role, home_uri};
use acloud_core::files::Permissions;
use acloud_core::iam::{Kind as IamKind, Resource};
use sqlx::PgPool;

use crate::common::*;

async fn admin(w: &World) -> i64 {
    let id = user(w, "root").await;
    sqlx::query("UPDATE users SET is_admin = TRUE WHERE id = $1")
        .bind(id)
        .execute(&w.db)
        .await
        .expect("admin");
    id
}

#[sqlx::test]
async fn file_and_office_explanations_match_the_real_checks(db: PgPool) {
    let w = world(db);
    let root = admin(&w).await;
    let ann = user(&w, "ann").await;
    let viewer = user(&w, "viewer").await;
    let editor = user(&w, "editor").await;
    let ann_root = root_id(&w, ann).await;
    let folder = dir(&w, ann, ann_root, "d").await.node.id;
    let note = file(&w, ann, folder, "n.txt", "x").await.node.id;
    share_with(&w, ann, folder, viewer, Permissions::VIEWER).await;
    share_with(&w, ann, folder, editor, Permissions::EDITOR).await;
    let node = Resource {
        kind: IamKind::Node,
        id: note,
    };
    for (who, may_edit) in [(ann, true), (editor, true), (viewer, false)] {
        for action in ["files.node.update", "office.doc.edit"] {
            let explained = w
                .cloud
                .iam
                .explain(root, who, action, node)
                .await
                .expect("explain");
            assert_eq!(explained.decision.allowed, may_edit, "{who} {action}");
        }
        let explained = w
            .cloud
            .iam
            .explain(root, who, "office.doc.view", node)
            .await
            .expect("view");
        assert!(explained.decision.allowed);
        let real = w.cloud.files.find(who, note).await.expect("find");
        assert_eq!(real.permissions.allows(Permissions::UPDATE), may_edit);
    }
    let who = w
        .cloud
        .iam
        .who_can(root, "files.node.delete", node)
        .await
        .expect("who");
    let mut names: Vec<&str> = who.iter().map(|f| f.person.username.as_str()).collect();
    names.sort_unstable();
    assert_eq!(names, ["ann", "editor"]);
    let found = w.cloud.iam.what_can(root, viewer).await.expect("what");
    assert!(
        found
            .holdings
            .iter()
            .any(|h| h.resource.kind == IamKind::System)
    );
}

#[sqlx::test]
async fn calendar_and_call_explanations_match_the_real_checks(db: PgPool) {
    let w = world(db);
    let root = admin(&w).await;
    let ann = user(&w, "ann").await;
    let reader = user(&w, "reader").await;
    let writer = user(&w, "writer").await;
    for (who, role) in [(reader, Role::View), (writer, Role::Edit)] {
        w.cloud
            .collections
            .share_with_user(ann, Kind::Calendar, "personal", who, role)
            .await
            .expect("share");
    }
    let shared = home_uri("personal", "ann");
    for (who, may_write) in [(reader, false), (writer, true)] {
        let collection = w
            .cloud
            .collections
            .access(who, Kind::Calendar, &shared)
            .await
            .expect("access")
            .collection
            .id;
        let resource = Resource {
            kind: IamKind::Collection,
            id: collection,
        };
        let explained = w
            .cloud
            .iam
            .explain(root, who, "collections.items.write", resource)
            .await
            .expect("explain");
        let real = w
            .cloud
            .calendars
            .create(
                who,
                &shared,
                &EventFields::blank("2026-06-01T10:00:00"),
                &[],
            )
            .await
            .is_ok();
        assert_eq!(explained.decision.allowed, may_write);
        assert_eq!(real, may_write);
    }
    let room = w
        .cloud
        .calls
        .create_room(
            ann,
            NewRoom {
                title: "t".into(),
                event_uid: None,
                lobby: true,
            },
        )
        .await
        .expect("room");
    let knock = w
        .cloud
        .calls
        .request_admission(&room, "G")
        .await
        .expect("knock");
    for (who, may) in [(ann, true), (reader, false)] {
        let explained = w
            .cloud
            .iam
            .explain(root, who, "calls.guest.admit", Resource::call(room.id))
            .await
            .expect("explain");
        assert_eq!(explained.decision.allowed, may);
        let real = w
            .cloud
            .calls
            .decide(who, room.id, knock.id, true)
            .await
            .is_ok();
        assert_eq!(real, may);
    }
}

#[sqlx::test]
async fn system_and_call_scoped_rules_show_up_in_what_can_and_who_can(db: PgPool) {
    let w = world(db);
    let root = admin(&w).await;
    let ann = user(&w, "ann").await;
    let new_room = |title: &str| NewRoom {
        title: title.into(),
        event_uid: None,
        lobby: true,
    };
    let one = w
        .cloud
        .calls
        .create_room(ann, new_room("one"))
        .await
        .expect("one");
    let two = w
        .cloud
        .calls
        .create_room(ann, new_room("two"))
        .await
        .expect("two");
    w.cloud
        .collections
        .share_with_user(ann, Kind::Calendar, "personal", root, Role::View)
        .await
        .expect("share");
    let scoped = crate::scoped(
        crate::deny("No guests in one", &["calls.guest.admit"]),
        Resource::call(one.id),
    );
    crate::rule(&w.cloud, root, &scoped).await;
    crate::rule(
        &w.cloud,
        root,
        &crate::deny("External sharing off", &["files.share.link"]),
    )
    .await;
    let found = w.cloud.iam.what_can(root, ann).await.expect("what");
    let holding = |resource: Resource| {
        found
            .holdings
            .iter()
            .find(|h| h.resource == resource)
            .expect("holding")
    };
    assert!(
        holding(Resource::call(one.id))
            .denied
            .contains(&"calls.guest.admit".to_owned())
    );
    assert!(
        holding(Resource::call(two.id))
            .allowed
            .contains(&"calls.guest.admit".to_owned())
    );
    assert!(
        holding(Resource::SYSTEM)
            .denied
            .contains(&"files.share.link".to_owned())
    );
    assert!(
        found
            .holdings
            .iter()
            .any(|h| h.resource.kind == IamKind::Collection)
    );
    let who = w
        .cloud
        .iam
        .who_can(root, "calls.guest.admit", Resource::call(one.id))
        .await
        .expect("who");
    assert!(who.is_empty());
    let who = w
        .cloud
        .iam
        .who_can(root, "calls.guest.admit", Resource::call(two.id))
        .await
        .expect("who");
    assert_eq!(who.len(), 1);
}
