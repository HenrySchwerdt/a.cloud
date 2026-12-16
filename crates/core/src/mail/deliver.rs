use bytes::Bytes;

use super::Mail;
use super::append::{Appended, Placement, Prepared, check_quota, insert_and_place};
use super::flags::Flags;
use super::lock::{lock_one, user_turn};
use super::mailboxes::Role;
use crate::{Error, Result};

pub const MAX_MESSAGE_BYTES: i64 = 50 * 1024 * 1024;
pub const MAX_RECIPIENTS: usize = 1000;
const MAX_KEY_BYTES: usize = 200;

#[derive(Clone, Debug, Default)]
pub struct DeliveryOptions {
    pub key: Option<String>,
    pub role: Option<Role>,
    pub flags: Flags,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum RecipientOutcome {
    Delivered(Appended),
    Duplicate,
    QuotaExceeded,
    Rejected,
    Temporary,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DeliveryReport {
    pub blob: String,
    pub size: i64,
    pub recipients: Vec<(i64, RecipientOutcome)>,
}

async fn is_active(conn: &mut sqlx::PgConnection, user_id: i64) -> Result<bool> {
    Ok(sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND NOT is_disabled AND deleted_at IS NULL AND NOT is_team)",
    )
    .bind(user_id)
    .fetch_one(conn)
    .await?)
}

impl Mail {
    async fn is_active(&self, user_id: i64) -> Result<bool> {
        is_active(&mut *self.db.acquire().await?, user_id).await
    }

    pub async fn deliver(&self, recipients: &[i64], raw: Bytes) -> Result<DeliveryReport> {
        self.deliver_with(recipients, raw, &DeliveryOptions::default())
            .await
    }

    pub async fn deliver_with(
        &self,
        recipients: &[i64],
        raw: Bytes,
        options: &DeliveryOptions,
    ) -> Result<DeliveryReport> {
        if recipients.is_empty() || recipients.len() > MAX_RECIPIENTS {
            return Err(Error::invalid("recipients", "use 1 to 1000 recipients"));
        }
        if let Some(key) = &options.key
            && (key.is_empty() || key.len() > MAX_KEY_BYTES || key.chars().any(char::is_control))
        {
            return Err(Error::invalid("key", "the delivery key is not usable"));
        }
        let flags = options.flags.normalized()?;
        let prepared = self.prepare(&raw).await?;
        let role = options.role.unwrap_or(Role::Inbox);
        let mut seen = Vec::with_capacity(recipients.len());
        let mut outcomes = Vec::with_capacity(recipients.len());
        for user_id in recipients {
            if seen.contains(user_id) {
                continue;
            }
            seen.push(*user_id);
            let outcome = match self
                .deliver_one(*user_id, role, &flags, options.key.as_deref(), &prepared)
                .await
            {
                Ok(outcome) => outcome,
                Err(Error::QuotaExceeded) => RecipientOutcome::QuotaExceeded,
                Err(Error::NotFound) => RecipientOutcome::Rejected,
                Err(error) => {
                    tracing::warn!(%error, user_id, "a delivery failed and can be retried");
                    RecipientOutcome::Temporary
                }
            };
            outcomes.push((*user_id, outcome));
        }
        Ok(DeliveryReport {
            blob: prepared.blob.hash,
            size: prepared.blob.size,
            recipients: outcomes,
        })
    }

    async fn deliver_one(
        &self,
        user_id: i64,
        role: Role,
        flags: &Flags,
        key: Option<&str>,
        prepared: &Prepared,
    ) -> Result<RecipientOutcome> {
        if !self.is_active(user_id).await? {
            return Ok(RecipientOutcome::Rejected);
        }
        let mailbox_id = self.mailbox_by_role(user_id, role).await?.id;
        let usage = self.files_usage(user_id).await?;
        let mut tx = self.db.begin().await?;
        user_turn(&mut tx, user_id).await?;
        if !is_active(&mut tx, user_id).await? {
            return Ok(RecipientOutcome::Rejected);
        }
        if let Some(key) = key {
            let is_known: bool = sqlx::query_scalar(
                "SELECT EXISTS (SELECT 1 FROM mail_messages WHERE user_id = $1 AND delivery_key = $2)",
            )
            .bind(user_id)
            .bind(key)
            .fetch_one(&mut *tx)
            .await?;
            if is_known {
                return Ok(RecipientOutcome::Duplicate);
            }
        }
        let mailbox = lock_one(&mut tx, user_id, mailbox_id).await?;
        check_quota(&mut tx, usage, user_id, prepared.blob.size).await?;
        let placement = Placement {
            user_id,
            mailbox,
            flags,
            internal_date: prepared.received_at,
            delivery_key: key,
        };
        let outcome = match insert_and_place(&mut tx, &placement, prepared).await? {
            Some(appended) => RecipientOutcome::Delivered(appended),
            None => RecipientOutcome::Duplicate,
        };
        tx.commit().await?;
        Ok(outcome)
    }
}
