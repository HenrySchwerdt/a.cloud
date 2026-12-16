use std::collections::BTreeMap;
use std::net::IpAddr;

use acloud_core::identity::{NewAuditEvent, Outcome};
use acloud_core::users::User;
use acloud_core::{Cloud, Error, Result};

pub const MAX_LOGIN_BYTES: usize = 320;
pub const MAX_SECRET_BYTES: usize = 128;

#[derive(Clone)]
pub struct Account {
    pub user_id: i64,
    pub login: String,
    token_id: i64,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Denied {
    Credentials,
    Throttled,
    Unavailable,
}

#[derive(Clone)]
pub struct Authenticator {
    cloud: Cloud,
    protocol: &'static str,
}

impl Authenticator {
    pub const fn new(cloud: Cloud, protocol: &'static str) -> Self {
        Self { cloud, protocol }
    }

    pub async fn authenticate(
        &self,
        login: &str,
        secret: &str,
        client: IpAddr,
    ) -> std::result::Result<Account, Denied> {
        match self.verify(login, secret, client).await {
            Ok((user, token_id)) => Ok(Account {
                user_id: user.id,
                login: login.to_owned(),
                token_id,
            }),
            Err(Error::Throttled) => Err(Denied::Throttled),
            Err(Error::Unauthorized | Error::NotFound) => Err(Denied::Credentials),
            Err(_) => Err(Denied::Unavailable),
        }
    }

    pub async fn verify(&self, login: &str, secret: &str, client: IpAddr) -> Result<(User, i64)> {
        let client_key = client.to_string();
        let outcome = if is_malformed(login, secret) {
            Err(Error::Unauthorized)
        } else {
            self.cloud
                .tokens
                .authenticate_app_token(login, secret, &client_key)
                .await
        };
        self.record(login, &client_key, &outcome).await;
        outcome
    }

    pub async fn is_current(&self, account: &Account) -> bool {
        self.is_active(account.user_id, account.token_id).await
    }

    pub async fn is_active(&self, user_id: i64, token_id: i64) -> bool {
        matches!(
            self.cloud
                .tokens
                .is_app_token_active(user_id, token_id)
                .await,
            Ok(true)
        )
    }

    async fn record(&self, login: &str, client: &str, outcome: &Result<(User, i64)>) {
        let (actor_id, result) = match outcome {
            Ok((user, _)) => (Some(user.id), Outcome::Ok),
            Err(_) => (None, Outcome::Fail),
        };
        let mut details = BTreeMap::new();
        details.insert("protocol".to_owned(), self.protocol.to_owned());
        if let Err(error) = outcome {
            details.insert("reason".to_owned(), error.to_string());
        }
        let event = NewAuditEvent {
            actor_id,
            actor_name: login
                .chars()
                .filter(|c| !c.is_control())
                .take(120)
                .collect(),
            action: format!("mail.{}.login", self.protocol),
            outcome: result,
            object_type: "mail".to_owned(),
            object_id: String::new(),
            object_label: String::new(),
            ip: client.to_owned(),
            user_agent: String::new(),
            details,
        };
        if let Err(error) = self.cloud.identity.audit.record(event).await {
            tracing::warn!(%error, "the audit row of a mail login could not be written");
        }
    }
}

fn is_malformed(login: &str, secret: &str) -> bool {
    login.is_empty()
        || secret.is_empty()
        || login.len() > MAX_LOGIN_BYTES
        || secret.len() > MAX_SECRET_BYTES
        || login.chars().any(char::is_control)
}
