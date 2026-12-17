use super::Home;

const THEMES: [&str; 3] = ["system", "light", "dark"];

impl Home {
    pub async fn theme(&self, user_id: i64) -> crate::Result<String> {
        let stored: Option<String> = sqlx::query_scalar(
            "SELECT value FROM user_preferences WHERE user_id = $1 AND key = 'theme'",
        )
        .bind(user_id)
        .fetch_optional(&self.db)
        .await?;

        Ok(stored.unwrap_or_else(|| "system".to_owned()))
    }

    pub async fn set_theme(&self, user_id: i64, theme: &str) -> crate::Result<()> {
        if !THEMES.contains(&theme) {
            return Err(crate::Error::invalid("theme", "unknown theme"));
        }
        sqlx::query(
            "INSERT INTO user_preferences (user_id, key, value) VALUES ($1, 'theme', $2)
             ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value",
        )
        .bind(user_id)
        .bind(theme)
        .execute(&self.db)
        .await?;

        Ok(())
    }
}
