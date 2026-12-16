use crate::common::*;
use acloud_core::files::{Permissions, Target};
use sqlx::PgPool;

fn target(parent_id: i64, name: &str) -> Target {
    Target {
        parent_id,
        name: name.to_owned(),
        is_overwrite: false,
    }
}

#[sqlx::test]
async fn the_last_editor_is_recorded_on_put_rename_and_restore_and_named_in_listings(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let ar = root_id(&w, ann).await;
    let docs = dir(&w, ann, ar, "docs").await.node.id;
    share_with(&w, ann, docs, bob, Permissions::EDITOR).await;
    let note = file(&w, ann, docs, "note.txt", "one").await;
    assert_eq!(note.node.modified_by, Some(ann));

    let by_bob = file(&w, bob, docs, "note.txt", "two").await;
    assert_eq!(by_bob.node.modified_by, Some(bob));
    assert_eq!(by_bob.modified_by_username.as_deref(), Some("bob"));

    let listed = w.cloud.files.children(ann, docs).await.unwrap();
    assert_eq!(listed[0].modified_by_username.as_deref(), Some("bob"));

    let renamed = w
        .cloud
        .files
        .relocate(ann, note.node.id, target(docs, "renamed.txt"))
        .await
        .unwrap();
    assert_eq!(renamed.entry.node.modified_by, Some(ann));

    w.cloud.files.trash(ann, note.node.id).await.unwrap();
    let restored = w.cloud.files.restore(ann, note.node.id).await.unwrap();
    assert_eq!(restored.node.modified_by, Some(ann));
}

#[sqlx::test]
async fn old_rows_have_no_editor_and_a_copy_is_credited_to_whoever_copied(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let ar = root_id(&w, ann).await;
    let old = file(&w, ann, ar, "old.txt", "x").await;
    sqlx::query("UPDATE nodes SET modified_by = NULL WHERE id = $1")
        .bind(old.node.id)
        .execute(&w.db)
        .await
        .unwrap();
    let found = w.cloud.files.find(ann, old.node.id).await.unwrap();
    assert!(found.node.modified_by.is_none() && found.modified_by_name.is_none());

    let copy = w
        .cloud
        .files
        .copy(ann, old.node.id, target(ar, "copy.txt"))
        .await
        .unwrap();
    assert_eq!(copy.entry.node.modified_by, Some(ann));
}
