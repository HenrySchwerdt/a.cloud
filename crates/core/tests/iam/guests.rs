use acloud_core::Error;
use acloud_core::calls::NewRoom;
use acloud_core::files::Permissions;
use acloud_core::iam::{Principal, Resource};
use acloud_core::shares::{Grantee, NewGrantee};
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
async fn turning_external_sharing_off_also_closes_the_links_that_already_exist(db: PgPool) {
    let w = world(db);
    let root = admin(&w).await;
    let ann = user(&w, "ann").await;
    let ann_root = root_id(&w, ann).await;
    let folder = dir(&w, ann, ann_root, "d").await.node.id;
    let made = w
        .cloud
        .shares
        .create(ann, folder, NewGrantee::Link, terms(Permissions::VIEWER))
        .await
        .expect("link");
    let Grantee::Link { token, .. } = made.grantee else {
        panic!("not a link");
    };
    w.cloud.shares.open_link(&token).await.expect("open");
    let off = crate::deny("External sharing off", &["files.share.link"]);
    let rule = crate::rule(&w.cloud, root, &off).await;
    for attempt in [
        w.cloud.shares.open_link(&token).await.map(|_| ()),
        w.cloud.shares.link_entry(&token, &[]).await.map(|_| ()),
        w.cloud
            .shares
            .link_children(&token, folder)
            .await
            .map(|_| ()),
    ] {
        assert!(matches!(attempt, Err(Error::NotFound)));
    }
    w.cloud
        .iam
        .delete_rule(root, rule.id)
        .await
        .expect("delete");
    w.cloud.shares.open_link(&token).await.expect("open again");
}

#[sqlx::test]
async fn call_rooms_start_and_guest_admission_follow_rules(db: PgPool) {
    let w = world(db);
    let root = admin(&w).await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let room = w
        .cloud
        .calls
        .create_room(
            ann,
            NewRoom {
                title: "Standup".into(),
                event_uid: None,
                lobby: true,
            },
        )
        .await
        .expect("room");
    let waiting = w
        .cloud
        .calls
        .request_admission(&room, "Guest")
        .await
        .expect("knock");
    let no_guests = crate::deny("Guests may not be admitted", &["calls.guest.admit"]);
    let rule = crate::rule(&w.cloud, root, &no_guests).await;
    assert!(matches!(
        w.cloud.calls.decide(ann, room.id, waiting.id, true).await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(
        w.cloud.calls.decide(ben, room.id, waiting.id, true).await,
        Err(Error::NotFound)
    ));
    let explained = w
        .cloud
        .iam
        .explain(root, ann, "calls.guest.admit", Resource::call(room.id))
        .await
        .expect("explain");
    assert_eq!(explained.decision.denying_rule(), Some(rule.id));
    w.cloud
        .iam
        .delete_rule(root, rule.id)
        .await
        .expect("delete");
    w.cloud
        .calls
        .decide(ann, room.id, waiting.id, true)
        .await
        .expect("admitted");
    let mut no_start = crate::deny("Ben may not start calls", &["calls.room.start"]);
    no_start.principal = Some(Principal::User(ben));
    crate::rule(&w.cloud, root, &no_start).await;
    let again = NewRoom {
        title: "x".into(),
        event_uid: None,
        lobby: false,
    };
    assert!(matches!(
        w.cloud.calls.create_room(ben, again).await,
        Err(Error::Forbidden)
    ));
}
