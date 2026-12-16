use acloud_core::identity::AuditFilter;
use acloud_core::wiki::{Grantee, RestrictionSet, Role};
use sqlx::PgPool;

use crate::kit::*;

async fn events(w: &World, prefix: &str) -> Vec<acloud_core::identity::AuditEvent> {
    w.cloud
        .identity
        .audit
        .search(
            &AuditFilter {
                action: Some(prefix.to_owned()),
                ..AuditFilter::default()
            },
            100,
        )
        .await
        .expect("audit")
}

#[sqlx::test]
async fn rule_changes_and_rule_denials_are_audited(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let space = space(&w, ann, "AU").await;
    grant(&w, ann, space.id, ben, Role::Edit).await;
    let page = published(&w, ann, space.id, None, "P", "p").await;
    let made = crate::rule(&w.cloud, root, &crate::deny("tmp", &["wiki.page.comment"])).await;
    let mut fields = crate::deny("tmp2", &["wiki.page.comment"]);
    fields.enabled = false;
    w.cloud
        .iam
        .update_rule(root, made.id, &fields)
        .await
        .expect("update");
    w.cloud
        .iam
        .delete_rule(root, made.id)
        .await
        .expect("delete");
    let created = events(&w, "iam.rule.").await;
    let actions: Vec<&str> = created.iter().map(|e| e.action.as_str()).collect();
    for wanted in ["iam.rule.create", "iam.rule.update", "iam.rule.delete"] {
        assert!(actions.contains(&wanted), "{wanted}");
    }
    assert!(created.iter().all(|e| e.actor_name == "root"));
    assert!(events(&w, "iam.decision.").await.is_empty());
    let set = RestrictionSet {
        view: vec![Grantee::User(ben)],
        edit: vec![],
    };
    assert!(
        w.cloud
            .wiki
            .set_restrictions(ben, page, &set)
            .await
            .is_err()
    );
    let denied = events(&w, "iam.decision.deny").await;
    assert_eq!(denied.len(), 1);
    assert_eq!(denied[0].actor_name, "ben");
    assert_eq!(
        denied[0].details.0.get("action").map(String::as_str),
        Some("wiki.page.restrict")
    );
    assert!(w.cloud.wiki.set_restrictions(ann, page, &set).await.is_ok());
    assert_eq!(events(&w, "iam.decision.deny").await.len(), 1);
}
