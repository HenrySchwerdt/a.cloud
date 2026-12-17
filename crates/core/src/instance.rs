use std::collections::BTreeMap;

use sqlx::PgPool;

use crate::iam::catalogue::SHARE_LINK;
use crate::iam::{Condition, Effect, Iam, Resource, RuleFields};
use crate::identity::{Audit, NewAuditEvent, Outcome};
use crate::secret::unix_now;
use crate::settings::Settings;
use crate::{Error, Result};

pub const SWITCHABLE_APPS: [&str; 7] = [
    "calendar", "chat", "contacts", "mail", "meet", "projects", "wiki",
];
pub const LANGUAGES: [&str; 2] = ["en", "de"];
pub const MAX_LOGO_BYTES: usize = 256 * 1024;
const MAX_EXPIRY_DAYS: i64 = 3650;
const MAX_NAME_CHARS: usize = 60;
const LINKS_OFF_RULE: &str = "External sharing is off";

const NAME: &str = "instance.name";
const LANGUAGE: &str = "instance.language";
const START_PAGE: &str = "instance.start_page";
const APPS_OFF: &str = "instance.apps_off";
const LINKS_ON: &str = "links.enabled";
const LINK_EXPIRY: &str = "links.expiry_days";
const LINK_PASSWORD: &str = "links.password_required";

#[derive(Clone)]
pub struct Instance {
    db: PgPool,
    settings: Settings,
    iam: Iam,
    audit: Audit,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct InstanceSettings {
    pub name: String,
    pub language: String,
    pub start_page: String,
    pub disabled_apps: Vec<String>,
    pub links_enabled: bool,
    pub link_expiry_days: i64,
    pub link_password_required: bool,
    pub logo_version: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct InstanceChange {
    pub name: String,
    pub language: String,
    pub start_page: String,
    pub disabled_apps: Vec<String>,
    pub links_enabled: bool,
    pub link_expiry_days: i64,
    pub link_password_required: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Logo {
    pub mime: String,
    pub bytes: Vec<u8>,
    pub version: i64,
}

impl Instance {
    pub(crate) const fn new(db: PgPool, settings: Settings, iam: Iam, audit: Audit) -> Self {
        Self {
            db,
            settings,
            iam,
            audit,
        }
    }

    pub async fn read(&self) -> Result<InstanceSettings> {
        let keys = [
            NAME,
            LANGUAGE,
            START_PAGE,
            APPS_OFF,
            LINKS_ON,
            LINK_EXPIRY,
            LINK_PASSWORD,
        ];
        let stored: Vec<(String, String)> =
            sqlx::query_as("SELECT key, value FROM settings WHERE key = ANY($1)")
                .bind(&keys[..])
                .fetch_all(&self.db)
                .await?;
        let value = |key: &str, default: &str| {
            stored
                .iter()
                .find(|(name, _)| name == key)
                .map_or_else(|| default.to_owned(), |(_, found)| found.clone())
        };
        Ok(InstanceSettings {
            name: value(NAME, "a.cloud"),
            language: value(LANGUAGE, "en"),
            start_page: value(START_PAGE, "home"),
            disabled_apps: value(APPS_OFF, "")
                .split(',')
                .filter(|app| SWITCHABLE_APPS.contains(app))
                .map(str::to_owned)
                .collect(),
            links_enabled: value(LINKS_ON, "true") != "false",
            link_expiry_days: value(LINK_EXPIRY, "0").parse::<i64>().unwrap_or(0).max(0),
            link_password_required: value(LINK_PASSWORD, "false") == "true",
            logo_version: self.logo_version().await?,
        })
    }

    pub async fn update(&self, actor: i64, change: &InstanceChange) -> Result<InstanceSettings> {
        self.iam
            .require(actor, crate::iam::catalogue::MANAGE, Resource::SYSTEM)
            .await?;
        let name = change.name.trim();
        if name.is_empty() || name.chars().count() > MAX_NAME_CHARS {
            return Err(Error::invalid("name", "use 1 to 60 characters"));
        }
        if !LANGUAGES.contains(&change.language.as_str()) {
            return Err(Error::invalid("language", "unknown language"));
        }
        if !["home", "files"].contains(&change.start_page.as_str()) {
            return Err(Error::invalid("startPage", "use home or files"));
        }
        if let Some(app) = change
            .disabled_apps
            .iter()
            .find(|app| !SWITCHABLE_APPS.contains(&app.as_str()))
        {
            return Err(Error::invalid(
                "disabledApps",
                format!("{app} cannot be turned off"),
            ));
        }
        if !(0..=MAX_EXPIRY_DAYS).contains(&change.link_expiry_days) {
            return Err(Error::invalid("linkExpiryDays", "use 0 to 3650 days"));
        }
        self.settings.set(NAME, name).await?;
        self.settings.set(LANGUAGE, &change.language).await?;
        self.settings.set(START_PAGE, &change.start_page).await?;
        self.settings
            .set(APPS_OFF, &change.disabled_apps.join(","))
            .await?;
        self.settings
            .set(
                LINKS_ON,
                if change.links_enabled {
                    "true"
                } else {
                    "false"
                },
            )
            .await?;
        self.settings
            .set(LINK_EXPIRY, &change.link_expiry_days.to_string())
            .await?;
        self.settings
            .set(
                LINK_PASSWORD,
                if change.link_password_required {
                    "true"
                } else {
                    "false"
                },
            )
            .await?;
        self.apply_links_rule(actor, change.links_enabled).await?;
        self.record(actor, "instance.settings.update", name).await;
        self.read().await
    }

    async fn apply_links_rule(&self, actor: i64, links_enabled: bool) -> Result<()> {
        let rules = self.iam.list_rules(actor).await?;
        let existing: Vec<i64> = rules
            .iter()
            .filter(|rule| rule.builtin.is_none() && rule.name == LINKS_OFF_RULE)
            .map(|rule| rule.id)
            .collect();
        if links_enabled {
            for id in existing {
                self.iam.delete_rule(actor, id).await?;
            }
            return Ok(());
        }
        if existing.is_empty() {
            self.iam
                .create_rule(
                    actor,
                    &RuleFields {
                        name: LINKS_OFF_RULE.to_owned(),
                        description: "Set on the Settings page: nobody may create links that anyone with the address can open.".to_owned(),
                        effect: Effect::Deny,
                        actions: vec![SHARE_LINK.to_owned()],
                        principal: None,
                        scope: None,
                        condition: Condition::Always,
                        enabled: true,
                    },
                )
                .await?;
        }
        Ok(())
    }

    pub async fn logo(&self) -> Result<Option<Logo>> {
        let found: Option<(String, Vec<u8>, i64)> =
            sqlx::query_as("SELECT mime, bytes, updated_at FROM instance_logo WHERE id = 1")
                .fetch_optional(&self.db)
                .await?;
        Ok(found.map(|(mime, bytes, version)| Logo {
            mime,
            bytes,
            version,
        }))
    }

    async fn logo_version(&self) -> Result<Option<i64>> {
        Ok(
            sqlx::query_scalar("SELECT updated_at FROM instance_logo WHERE id = 1")
                .fetch_optional(&self.db)
                .await?,
        )
    }

    pub async fn set_logo(&self, actor: i64, mime: &str, bytes: &[u8]) -> Result<()> {
        self.iam
            .require(actor, crate::iam::catalogue::MANAGE, Resource::SYSTEM)
            .await?;
        if bytes.is_empty() || bytes.len() > MAX_LOGO_BYTES {
            return Err(Error::invalid(
                "logo",
                "the logo must be smaller than 256 KB",
            ));
        }
        sqlx::query(
            "INSERT INTO instance_logo (id, mime, bytes, updated_at) VALUES (1, $1, $2, $3)
             ON CONFLICT (id) DO UPDATE SET mime = excluded.mime, bytes = excluded.bytes, updated_at = excluded.updated_at",
        )
        .bind(mime)
        .bind(bytes)
        .bind(unix_now())
        .execute(&self.db)
        .await?;
        self.record(actor, "instance.logo.set", "logo").await;
        Ok(())
    }

    pub async fn remove_logo(&self, actor: i64) -> Result<()> {
        self.iam
            .require(actor, crate::iam::catalogue::MANAGE, Resource::SYSTEM)
            .await?;
        sqlx::query("DELETE FROM instance_logo WHERE id = 1")
            .execute(&self.db)
            .await?;
        self.record(actor, "instance.logo.remove", "logo").await;
        Ok(())
    }

    pub async fn link_terms(&self) -> Result<(i64, bool)> {
        let read = self.read().await?;
        Ok((read.link_expiry_days, read.link_password_required))
    }

    async fn record(&self, actor: i64, action: &str, label: &str) {
        let name: String = sqlx::query_scalar("SELECT username FROM users WHERE id = $1")
            .bind(actor)
            .fetch_optional(&self.db)
            .await
            .ok()
            .flatten()
            .unwrap_or_default();
        let event = NewAuditEvent {
            actor_id: Some(actor),
            actor_name: name,
            action: action.to_owned(),
            outcome: Outcome::Ok,
            object_type: "instance".to_owned(),
            object_id: String::new(),
            object_label: label.to_owned(),
            ip: String::new(),
            user_agent: String::new(),
            details: BTreeMap::new(),
        };
        let _ = self.audit.record(event).await;
    }
}
