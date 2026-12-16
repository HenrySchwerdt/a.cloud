use std::collections::BTreeMap;
use std::net::IpAddr;

use acloud_core::identity::{NewAuditEvent, Outcome};
use acloud_core::{Cloud, Error};

pub const MAX_LOGIN_BYTES: usize = 320;
pub const MAX_SECRET_BYTES: usize = 128;

#[derive(Clone)]
pub struct Account {
    pub user_id: i64,
    pub login: String,
    secret: std::sync::Arc<str>,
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
    ) -> Result<Account, Denied> {
        let client_key = client.to_string();
        if login.is_empty()
            || secret.is_empty()
            || login.len() > MAX_LOGIN_BYTES
            || secret.len() > MAX_SECRET_BYTES
            || login.chars().any(char::is_control)
        {
            self.record(None, login, &client_key, Outcome::Fail).await;
            return Err(Denied::Credentials);
        }
        let result = self
            .cloud
            .tokens
            .authenticate_app_token(login, secret, &client_key)
            .await;
        match result {
            Ok(user) => {
                self.record(Some(user.id), login, &client_key, Outcome::Ok)
                    .await;
                Ok(Account {
                    user_id: user.id,
                    login: login.to_owned(),
                    secret: secret.into(),
                })
            }
            Err(error) => {
                self.record(None, login, &client_key, Outcome::Fail).await;
                Err(match error {
                    Error::Throttled => Denied::Throttled,
                    Error::Unauthorized | Error::NotFound => Denied::Credentials,
                    _ => Denied::Unavailable,
                })
            }
        }
    }

    pub async fn is_current(&self, account: &Account) -> bool {
        matches!(
            self.cloud
                .tokens
                .app_token_is_valid(account.user_id, &account.secret)
                .await,
            Ok(true)
        )
    }

    async fn record(&self, actor: Option<i64>, login: &str, client: &str, outcome: Outcome) {
        let mut details = BTreeMap::new();
        details.insert("protocol".to_owned(), self.protocol.to_owned());
        let event = NewAuditEvent {
            actor_id: actor,
            actor_name: login.chars().filter(|c| !c.is_control()).collect(),
            action: format!("mail.{}.login", self.protocol),
            outcome,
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
