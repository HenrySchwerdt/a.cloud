use acloud_core::Error;
use acloud_core::iam::{Principal, Resource};
use acloud_core::wiki::{Grantee, RestrictionSet, Role};
use sqlx::PgPool;

use crate::kit::*;

#[sqlx::test]
async fn only_site_administrators_edit_rules(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let space = space(&w, ann, "E").await;
    let made = crate::rule(&w.cloud, root, &crate::deny("x", &["wiki.page.edit"])).await;
    assert!(
        matches!(w.cloud.iam.list_rules(ann).await, Err(Error::Forbidden)),
        "even a space admin may not read rules"
    );
    let fields = crate::deny("mine", &["wiki.page.edit"]);
    assert!(matches!(
        w.cloud.iam.create_rule(ann, &fields).await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(
        w.cloud.iam.update_rule(ann, made.id, &fields).await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(
        w.cloud.iam.delete_rule(ann, made.id).await,
        Err(Error::Forbidden)
    ));
    assert!(matches!(
        w.cloud
            .iam
            .who_can(ann, "wiki.page.view", Resource::space(space.id))
            .await,
        Err(Error::Forbidden)
    ));
}

#[sqlx::test]
async fn a_rule_cannot_grant_the_power_to_edit_rules(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let fields = crate::allow("sneaky", &["iam.manage"], Principal::User(ann));
    assert!(matches!(
        w.cloud.iam.create_rule(root, &fields).await,
        Err(Error::Invalid { .. })
    ));
    assert!(matches!(
        w.cloud.iam.list_rules(ann).await,
        Err(Error::Forbidden)
    ));
}

#[sqlx::test]
async fn a_rule_cannot_reveal_what_a_grant_or_restriction_hides(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let outsider = user(&w, "out").await;
    let space = space(&w, ann, "H").await;
    grant(&w, ann, space.id, ben, Role::Edit).await;
    let page = published(&w, ann, space.id, None, "Hidden", "h").await;
    w.cloud
        .wiki
        .set_restrictions(
            ann,
            page,
            &RestrictionSet {
                view: vec![Grantee::User(ann)],
                edit: vec![],
            },
        )
        .await
        .expect("restrict");
    let fields = crate::allow(
        "open everything",
        &["wiki.page.view", "wiki.page.edit"],
        Principal::User(ben),
    );
    crate::rule(&w.cloud, root, &fields).await;
    let fields = crate::allow("open space", &["wiki.page.view"], Principal::User(outsider));
    crate::rule(&w.cloud, root, &fields).await;
    assert!(matches!(
        w.cloud.wiki.page(ben, page).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        w.cloud.wiki.page(outsider, page).await,
        Err(Error::NotFound)
    ));
}

#[sqlx::test]
async fn an_allow_rule_widens_only_what_the_person_can_already_see(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let space = space(&w, ann, "W").await;
    grant(&w, ann, space.id, ben, Role::View).await;
    let page = published(&w, ann, space.id, None, "P", "p").await;
    assert!(matches!(
        w.cloud
            .wiki
            .publish(ben, page, None, Some(doc_with("x")), None, "")
            .await,
        Err(Error::Forbidden)
    ));
    let fields = crate::scoped(
        crate::allow("ben edits W", &["wiki.page.edit"], Principal::User(ben)),
        Resource::space(space.id),
    );
    crate::rule(&w.cloud, root, &fields).await;
    w.cloud
        .wiki
        .publish(ben, page, None, Some(doc_with("x")), None, "")
        .await
        .expect("allowed by the rule");
    assert!(matches!(
        w.cloud
            .wiki
            .set_space_grant(ben, space.id, &Grantee::User(ben), Some(Role::Admin))
            .await,
        Err(Error::Forbidden)
    ));
}

#[sqlx::test]
async fn built_in_rules_cannot_be_deleted_or_rewritten(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let rules = w.cloud.iam.list_rules(root).await.expect("rules");
    let built_in = rules
        .iter()
        .find(|rule| rule.builtin.is_some())
        .expect("built in");
    assert!(matches!(
        w.cloud.iam.delete_rule(root, built_in.id).await,
        Err(Error::Forbidden)
    ));
    let mut fields = crate::deny("renamed", &["wiki.page.view"]);
    fields.enabled = built_in.enabled;
    let kept = w
        .cloud
        .iam
        .update_rule(root, built_in.id, &fields)
        .await
        .expect("update");
    assert_eq!(kept.name, built_in.name);
    assert_eq!(kept.actions, built_in.actions);
}
