use std::collections::BTreeMap;

use acloud_core::identity::{AuditFilter, NewAuditEvent, Outcome};
use sqlx::PgPool;

use crate::common::{World, user, world};

fn event(actor: &str, action: &str, outcome: Outcome) -> NewAuditEvent {
    NewAuditEvent {
        actor_id: None,
        actor_name: actor.to_owned(),
        action: action.to_owned(),
        outcome,
        object_type: "user".to_owned(),
        object_id: "7".to_owned(),
        object_label: "seven".to_owned(),
        ip: "203.0.113.9".to_owned(),
        user_agent: "Firefox".to_owned(),
        details: BTreeMap::new(),
    }
}

async fn log(w: &World, actor: &str, action: &str, outcome: Outcome) -> i64 {
    w.cloud
        .identity
        .audit
        .record(event(actor, action, outcome))
        .await
        .unwrap()
}

#[sqlx::test]
async fn the_log_is_append_only_even_for_the_application_connection(db: PgPool) {
    let w = world(db);
    let id = log(&w, "ann", "auth.login", Outcome::Ok).await;

    let update = sqlx::query("UPDATE audit_events SET action = 'x' WHERE id = $1")
        .bind(id)
        .execute(&w.db)
        .await;
    let delete = sqlx::query("DELETE FROM audit_events WHERE id = $1")
        .bind(id)
        .execute(&w.db)
        .await;
    let truncate = sqlx::query("TRUNCATE audit_events").execute(&w.db).await;

    assert!(update.is_err());
    assert!(delete.is_err());
    assert!(truncate.is_err());
    let all = w
        .cloud
        .identity
        .audit
        .search(&AuditFilter::default(), 10)
        .await
        .unwrap();
    assert_eq!(all.len(), 1);
    assert_eq!(all[0].action, "auth.login");
}

#[sqlx::test]
async fn secrets_never_reach_the_log_and_long_values_are_cut(db: PgPool) {
    let w = world(db);
    let mut with_secrets = event("ann", "auth.login", Outcome::Fail);
    with_secrets.details = BTreeMap::from([
        ("password".to_owned(), "hunter2".to_owned()),
        ("client_secret".to_owned(), "s3cr3t".to_owned()),
        ("recovery_code".to_owned(), "ABCD".to_owned()),
        ("api_key".to_owned(), "k".to_owned()),
        ("method".to_owned(), "x".repeat(500)),
    ]);
    w.cloud.identity.audit.record(with_secrets).await.unwrap();

    let stored = w
        .cloud
        .identity
        .audit
        .search(&AuditFilter::default(), 1)
        .await
        .unwrap()
        .remove(0);
    let text = format!("{:?}", stored.details.0);

    for secret in ["hunter2", "s3cr3t", "ABCD"] {
        assert!(!text.contains(secret), "{secret}");
    }
    assert_eq!(stored.details.0["password"], "[redacted]");
    assert_eq!(stored.details.0["method"].len(), 200);
}

#[sqlx::test]
async fn admins_search_by_actor_action_outcome_text_and_time_with_paging(db: PgPool) {
    let w = world(db);
    log(&w, "ann", "auth.login", Outcome::Ok).await;
    log(&w, "ann", "auth.login", Outcome::Fail).await;
    log(&w, "bob", "share.create", Outcome::Ok).await;
    let last = log(&w, "bob", "admin.user.update", Outcome::Ok).await;
    let search = |filter: AuditFilter| {
        let audit = w.cloud.identity.audit.clone();
        async move { audit.search(&filter, 50).await.unwrap() }
    };

    assert_eq!(
        search(AuditFilter {
            actor: Some("AN".into()),
            ..AuditFilter::default()
        })
        .await
        .len(),
        2
    );
    assert_eq!(
        search(AuditFilter {
            action: Some("auth.".into()),
            ..AuditFilter::default()
        })
        .await
        .len(),
        2
    );
    assert_eq!(
        search(AuditFilter {
            outcome: Some("fail".into()),
            ..AuditFilter::default()
        })
        .await
        .len(),
        1
    );
    assert_eq!(
        search(AuditFilter {
            text: Some("203.0.113".into()),
            ..AuditFilter::default()
        })
        .await
        .len(),
        4
    );
    assert_eq!(
        search(AuditFilter {
            object: Some("seven".into()),
            ..AuditFilter::default()
        })
        .await
        .len(),
        4
    );
    assert_eq!(
        search(AuditFilter {
            from: Some(i64::MAX - 1),
            ..AuditFilter::default()
        })
        .await
        .len(),
        0
    );
    let older = search(AuditFilter {
        before_id: Some(last),
        ..AuditFilter::default()
    })
    .await;
    assert_eq!(older.len(), 3);
    assert!(older.windows(2).all(|pair| pair[0].id > pair[1].id));
}

#[sqlx::test]
async fn retention_removes_only_old_events_and_zero_keeps_everything(db: PgPool) {
    let w = world(db);
    for age_days in [400_i64, 40, 1] {
        sqlx::query(
            "INSERT INTO audit_events (at, actor_name, action, outcome, object_type, object_id, object_label, ip, user_agent)
             VALUES (extract(epoch FROM now())::bigint - $1 * 86400, 'x', 'a', 'ok', '', '', '', '', '')",
        )
        .bind(age_days)
        .execute(&w.db)
        .await
        .unwrap();
    }
    assert_eq!(w.cloud.identity.audit.retention_days().await.unwrap(), 365);

    assert_eq!(w.cloud.identity.audit.purge_expired().await.unwrap(), 1);
    w.cloud.identity.audit.set_retention_days(30).await.unwrap();
    assert_eq!(w.cloud.identity.audit.purge_expired().await.unwrap(), 1);
    w.cloud.identity.audit.set_retention_days(0).await.unwrap();
    assert_eq!(w.cloud.identity.audit.purge_expired().await.unwrap(), 0);
    assert!(w.cloud.identity.audit.set_retention_days(-1).await.is_err());
    assert_eq!(
        w.cloud
            .identity
            .audit
            .search(&AuditFilter::default(), 10)
            .await
            .unwrap()
            .len(),
        1
    );
}

#[sqlx::test]
async fn a_new_device_is_noticed_only_after_the_first_one(db: PgPool) {
    let w = world(db);
    let id = user(&w, "ann").await;
    let devices = &w.cloud.identity.devices;

    assert!(!devices.is_new(id, "Firefox 130").await.unwrap());
    assert!(!devices.is_new(id, "firefox 130 ").await.unwrap());
    assert!(devices.is_new(id, "Nextcloud-android").await.unwrap());
    assert!(!devices.is_new(id, "Nextcloud-android").await.unwrap());
}

#[sqlx::test]
async fn notices_are_listed_counted_and_read_per_person(db: PgPool) {
    let w = world(db);
    let ann = user(&w, "ann").await;
    let bob = user(&w, "bob").await;
    let notices = &w.cloud.identity.notices;
    notices
        .create(ann, "new_device", "Sign-in from a new device")
        .await
        .unwrap();
    notices
        .create(ann, "new_device", "Another one")
        .await
        .unwrap();
    notices.create(bob, "new_device", "Bob's").await.unwrap();

    assert_eq!(notices.unread(ann).await.unwrap(), 2);
    let first = notices.list(ann, 10).await.unwrap().remove(0);
    assert!(notices.mark_read(bob, first.id).await.is_err());
    notices.mark_read(ann, first.id).await.unwrap();
    assert_eq!(notices.unread(ann).await.unwrap(), 1);
    notices.mark_all_read(ann).await.unwrap();
    assert_eq!(notices.unread(ann).await.unwrap(), 0);
    assert_eq!(notices.unread(bob).await.unwrap(), 1);
}

#[sqlx::test]
async fn connected_apps_show_the_address_of_their_last_use_and_end_together(db: PgPool) {
    let w = world(db);
    let id = user(&w, "ann").await;
    let (_, first) = w.cloud.tokens.issue(id, "Nextcloud-android").await.unwrap();
    w.cloud.tokens.issue(id, "Nextcloud-desktop").await.unwrap();
    w.cloud
        .tokens
        .authenticate("ann", &first, "198.51.100.23")
        .await
        .unwrap();

    let apps = w.cloud.identity.sessions.apps(id).await.unwrap();

    assert_eq!(apps.len(), 2);
    let used = apps
        .iter()
        .find(|app| app.name == "Nextcloud-android")
        .unwrap();
    assert_eq!(used.last_ip.as_deref(), Some("198.51.100.23"));
    assert!(used.last_used_at.is_some());
    assert_eq!(w.cloud.identity.sessions.end_all_apps(id).await.unwrap(), 2);
    assert!(w.cloud.identity.sessions.apps(id).await.unwrap().is_empty());
}
