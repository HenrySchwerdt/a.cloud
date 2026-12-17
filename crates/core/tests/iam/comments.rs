use acloud_core::Error;
use acloud_core::iam::Resource;
use acloud_core::wiki::{NewComment, Role};
use sqlx::PgPool;

use crate::kit::*;

#[sqlx::test]
async fn moderating_other_peoples_comments_is_an_action_a_rule_can_deny(db: PgPool) {
    let w = world(db);
    let root = site_admin(&w, "root").await;
    let ann = user(&w, "ann").await;
    let ben = user(&w, "ben").await;
    let space = space(&w, ann, "CM").await;
    grant(&w, ann, space.id, ben, Role::Comment).await;
    let page = published(&w, ann, space.id, None, "P", "p").await;
    let comment = |body: &str| NewComment {
        parent_id: None,
        body: body.to_owned(),
        anchor: None,
    };
    w.cloud
        .wiki
        .add_comment(ben, page, &comment("one"))
        .await
        .expect("comment");
    let found = w.cloud.wiki.comments(ann, page).await.expect("list");
    let id = found[0].id;
    let rule = crate::scoped(
        crate::deny("Nobody moderates here", &["wiki.comment.moderate"]),
        Resource::space(space.id),
    );
    let made = crate::rule(&w.cloud, root, &rule).await;
    assert!(matches!(
        w.cloud.wiki.delete_comment(ann, id).await,
        Err(Error::Forbidden)
    ));
    w.cloud
        .iam
        .delete_rule(root, made.id)
        .await
        .expect("delete rule");
    w.cloud
        .wiki
        .delete_comment(ann, id)
        .await
        .expect("admin moderates");
}
