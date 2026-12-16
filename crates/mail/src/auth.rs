use std::collections::BTreeMap;
use std::net::IpAddr;

use acloud_core::identity::{NewAuditEvent, Outcome};
use acloud_core::users::User;
use acloud_core::{Cloud, Error, Result};

const MAX_LOGIN_BYTES: usize = 320;
const MAX_SECRET_BYTES: usize = 1024;

pub async fn authenticate(
    cloud: &Cloud,
    username: &str,
    secret: &str,
    peer: IpAddr,
) -> Result<User> {
    authenticate_token(cloud, username, secret, peer)
        .await
        .map(|(user, _)| user)
}

pub async fn authenticate_token(
    cloud: &Cloud,
    username: &str,
    secret: &str,
    peer: IpAddr,
) -> Result<(User, i64)> {
    let outcome = if username.is_empty()
        || secret.is_empty()
        || username.len() > MAX_LOGIN_BYTES
        || secret.len() > MAX_SECRET_BYTES
    {
        Err(Error::Unauthorized)
    } else {
        cloud
            .tokens
            .authenticate_app_token(username, secret, &peer.to_string())
            .await
    };
    record(cloud, username, peer, &outcome).await;
    outcome
}

async fn record(cloud: &Cloud, username: &str, peer: IpAddr, outcome: &Result<(User, i64)>) {
    let (actor_id, result) = match outcome {
        Ok((user, _)) => (Some(user.id), Outcome::Ok),
        Err(_) => (None, Outcome::Fail),
    };
    let mut details = BTreeMap::new();
    details.insert("protocol".to_owned(), "mail".to_owned());
    if let Err(error) = outcome {
        details.insert("reason".to_owned(), error.to_string());
    }
    let event = NewAuditEvent {
        actor_id,
        actor_name: username.chars().take(120).collect(),
        action: "mail.login".to_owned(),
        outcome: result,
        object_type: "mail".to_owned(),
        object_id: String::new(),
        object_label: String::new(),
        ip: peer.to_string(),
        user_agent: String::new(),
        details,
    };
    if let Err(error) = cloud.identity.audit.record(event).await {
        tracing::warn!(%error, "could not record a mail login");
    }
}
