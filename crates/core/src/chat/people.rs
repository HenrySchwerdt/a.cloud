use super::Chat;
use crate::secret::{digest, random_token, unix_now};
use crate::{Error, Result};

const LOGIN_TOKEN_LENGTH: usize = 48;
const MAX_LOGIN_TOKEN_LIFETIME: i64 = 600;

impl Chat {
    pub async fn issue_login_token(&self, user_id: i64, lifetime_seconds: i64) -> Result<String> {
        let token = format!("acl_{}", random_token(LOGIN_TOKEN_LENGTH));
        let now = unix_now();
        sqlx::query("DELETE FROM chat_login_tokens WHERE expires_at < $1")
            .bind(now)
            .execute(&self.db)
            .await?;
        let inserted = sqlx::query(
            "INSERT INTO chat_login_tokens (token_hash, user_id, expires_at) \
             SELECT $1, id, $3 FROM users WHERE id = $2 AND NOT is_disabled AND NOT is_team",
        )
        .bind(digest(&token).as_slice())
        .bind(user_id)
        .bind(now + lifetime_seconds.clamp(1, MAX_LOGIN_TOKEN_LIFETIME))
        .execute(&self.db)
        .await?;
        if inserted.rows_affected() == 0 {
            return Err(Error::Unauthorized);
        }
        Ok(token)
    }

    pub async fn redeem_login_token(&self, token: &str) -> Result<i64> {
        let redeemed: Option<i64> = sqlx::query_scalar(
            "DELETE FROM chat_login_tokens t USING users u \
             WHERE t.token_hash = $1 AND t.expires_at >= $2 AND u.id = t.user_id AND NOT u.is_disabled \
             RETURNING t.user_id",
        )
        .bind(digest(token).as_slice())
        .bind(unix_now())
        .fetch_optional(&self.db)
        .await?;
        redeemed.ok_or(Error::Unauthorized)
    }

    pub async fn usernames(&self, user_ids: &[i64]) -> Result<Vec<(i64, String)>> {
        Ok(sqlx::query_as(
            "SELECT id, username FROM users WHERE id = ANY($1) AND NOT is_team",
        )
        .bind(user_ids)
        .fetch_all(&self.db)
        .await?)
    }

    pub async fn user_ids_of(&self, usernames: &[String]) -> Result<Vec<(i64, String)>> {
        Ok(sqlx::query_as(
            "SELECT id, username FROM users WHERE lower(username) = ANY($1) \
             AND NOT is_team AND NOT is_disabled AND deleted_at IS NULL",
        )
        .bind(usernames)
        .fetch_all(&self.db)
        .await?)
    }
}
