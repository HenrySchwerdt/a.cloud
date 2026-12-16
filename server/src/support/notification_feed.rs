use acloud_api::{NotificationFeed, NotificationItem};
use acloud_core::Cloud;
use std::collections::BTreeMap;

const PER_SOURCE: i64 = 10;
const SHOWN: usize = 15;

pub async fn feed(cloud: &Cloud, user_id: i64) -> laravel::Result<NotificationFeed> {
    let failed = |error: acloud_core::Error| laravel::Error::new(500, error);
    let account = cloud
        .identity
        .notices
        .list(user_id, PER_SOURCE)
        .await
        .map_err(failed)?;
    let projects = cloud.projects.notices(user_id).await.map_err(failed)?;
    let unread = cloud
        .identity
        .notices
        .unread(user_id)
        .await
        .map_err(failed)?
        + cloud.projects.unread(user_id).await.map_err(failed)?;

    let mut items: Vec<NotificationItem> = account
        .into_iter()
        .map(|notice| NotificationItem {
            id: format!("account-{}", notice.id),
            source: "account".to_owned(),
            kind: notice.kind,
            details: serde_json::from_str(&notice.message).unwrap_or_default(),
            at: notice.created_at,
            read: notice.read_at.is_some(),
        })
        .collect();
    items.extend(
        projects
            .into_iter()
            .take(usize::try_from(PER_SOURCE).unwrap_or(10))
            .map(|notice| NotificationItem {
                id: format!("project-{}", notice.id),
                source: "project".to_owned(),
                kind: notice.kind,
                details: BTreeMap::from([
                    ("key".to_owned(), notice.issue_key),
                    ("summary".to_owned(), notice.issue_summary),
                    ("actor".to_owned(), notice.actor_name.unwrap_or_default()),
                ]),
                at: notice.created_at,
                read: notice.read,
            }),
    );
    items.sort_by_key(|item| std::cmp::Reverse(item.at));
    items.truncate(SHOWN);
    Ok(NotificationFeed { unread, items })
}
