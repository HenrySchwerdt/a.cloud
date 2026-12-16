use acloud_core::Error;
use acloud_core::iam::{Condition, Principal, Resource, RuleFields};
use acloud_core::wiki::{Grantee, RestrictionSet, Role};
use sqlx::PgPool;

use crate::kit::*;

fn only(user: i64) -> RestrictionSet {
    RestrictionSet {
        view: vec![Grantee::User(user)],
        edit: vec![],
    }
}

#[sqlx::test]
async fn only_space_admins_may_restrict_pages_by_default(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let space = space(&w, ann, "R").await;
    grant(&w, ann, space.id, ben, Role::Edit).await;
    let page = published(&w, ann, space.id, None, "P", "p").await;
    assert!(matches!(
        w.cloud.wiki.set_restrictions(ben, page, &only(ben)).await,
        Err(Error::Forbidden)
    ));
    w.cloud
        .wiki
        .set_restrictions(ann, page, &only(ann))
        .await
        .expect("admin restricts");
}

#[sqlx::test]
async fn an_administrator_can_switch_the_default_rule_off_and_on(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let space = space(&w, ann, "S").await;
    grant(&w, ann, space.id, ben, Role::Edit).await;
    let page = published(&w, ann, space.id, None, "P", "p").await;
    set_default_rule(&w, root, false).await;
    w.cloud
        .wiki
        .set_restrictions(ben, page, &only(ben))
        .await
        .expect("editors may restrict once the rule is off");
    set_default_rule(&w, root, true).await;
    assert!(matches!(
        w.cloud.wiki.set_restrictions(ben, page, &only(ben)).await,
        Err(Error::Forbidden)
    ));
}

#[sqlx::test]
async fn a_rule_can_name_a_lower_role_and_a_scope(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let one = space(&w, ann, "ONE").await;
    let two = space(&w, ann, "TWO").await;
    for space in [&one, &two] {
        grant(&w, ann, space.id, ben, Role::Edit).await;
    }
    set_default_rule(&w, root, false).await;
    let fields = RuleFields {
        condition: Condition::RoleBelow("edit".to_owned()),
        ..crate::scoped(
            crate::deny("Comment-only in ONE", &["wiki.page.restrict"]),
            Resource::space(one.id),
        )
    };
    crate::rule(&w.cloud, root, &fields).await;
    let in_one = published(&w, ann, one.id, None, "A", "a").await;
    let in_two = published(&w, ann, two.id, None, "B", "b").await;
    w.cloud
        .wiki
        .set_restrictions(ben, in_one, &only(ben))
        .await
        .expect("edit is not below edit");
    let fields = crate::deny("No restrictions in ONE", &["wiki.page.restrict"]);
    let denying = crate::scoped(fields, Resource::space(one.id));
    crate::rule(&w.cloud, root, &denying).await;
    assert!(matches!(
        w.cloud.wiki.set_restrictions(ben, in_one, &only(ben)).await,
        Err(Error::Forbidden)
    ));
    w.cloud
        .wiki
        .set_restrictions(ben, in_two, &only(ben))
        .await
        .expect("the scope leaves space TWO alone");
    let _ = Principal::User(ben);
}
