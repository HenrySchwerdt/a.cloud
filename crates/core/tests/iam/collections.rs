use acloud_core::Error;
use acloud_core::calendar::EventFields;
use acloud_core::collections::{Kind, Role, home_uri};
use acloud_core::iam::{Kind as IamKind, Resource};
use sqlx::PgPool;

use crate::common::{user, world};

#[sqlx::test]
async fn a_rule_can_take_writing_away_from_a_calendar_editor_and_the_explainer_says_so(db: PgPool) {
    let w = world(db);
    let root = user(&w, "root").await;
    sqlx::query("UPDATE users SET is_admin = TRUE WHERE id = $1")
        .bind(root)
        .execute(&w.db)
        .await
        .expect("admin");
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let cloud = &w.cloud;
    cloud
        .collections
        .share_with_user(ann, Kind::Calendar, "personal", ben, Role::Edit)
        .await
        .expect("share");
    let shared = home_uri("personal", "ann");
    let fields = || EventFields::blank("2026-06-01T10:00:00");
    cloud
        .calendars
        .create(ben, &shared, &fields(), &[])
        .await
        .expect("editors write");
    let collection = cloud
        .collections
        .access(ben, Kind::Calendar, &shared)
        .await
        .expect("access")
        .collection
        .id;
    let resource = Resource {
        kind: IamKind::Collection,
        id: collection,
    };
    let frozen = crate::deny("Frozen calendar", &["collections.items.write"]);
    let made = crate::rule(cloud, root, &crate::scoped(frozen, resource)).await;
    let refused = cloud.calendars.create(ben, &shared, &fields(), &[]).await;
    assert!(matches!(refused, Err(Error::Forbidden)));
    let explained = cloud
        .iam
        .explain(root, ben, "collections.items.write", resource)
        .await
        .expect("explain");
    assert!(!explained.decision.allowed);
    assert_eq!(explained.decision.denying_rule(), Some(made.id));
    cloud.iam.delete_rule(root, made.id).await.expect("delete");
    cloud
        .calendars
        .create(ben, &shared, &fields(), &[])
        .await
        .expect("allowed again");
}
