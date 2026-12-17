pub mod agents;
mod attempts;
pub use attempts::address_key;
mod auth_events;
pub mod backup;
mod blobs;
pub mod calendar;
pub mod calls;
pub mod chat;
pub mod collections;
pub mod contacts;
pub mod editing;
mod error;
pub mod files;
pub mod groups;
pub mod health;
pub mod home;
pub mod iam;
pub mod identity;
pub mod instance;
pub mod jobs;
pub mod locks;
pub mod mail;
pub mod notifications;
mod passwords;
mod pipeline;
pub mod projects;
pub mod transfers;
pub use pipeline::{BlobStream, Tap};
pub mod profile;
pub mod properties;
pub mod search;
pub mod secret;
pub mod security_overview;
pub mod settings;
pub mod shares;
pub mod storage_summary;
pub mod teams;
#[cfg(feature = "testing")]
pub mod testing;
pub mod throttle;
pub mod tokens;
pub mod uploads;
pub mod users;
pub mod wiki;

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use sqlx::postgres::PgPoolOptions;
use sqlx::{Connection, PgConnection, PgPool};

pub use blobs::{Blobs, StoredBlob};
pub use error::{Error, Result};

use properties::Properties;

use agents::Agents;
use backup::Backups;
use calendar::Calendars;
use calls::Calls;
use chat::Chat;
use collections::Collections;
use contacts::Contacts;
use editing::Editing;
use files::Files;
use groups::Groups;
use iam::Iam;
use identity::Audit;
use identity::Identity;
use jobs::Jobs;
use locks::Locks;
use mail::Mail;
use settings::Settings;
use shares::Shares;
use teams::Teams;
use tokens::Tokens;
use uploads::Uploads;
use users::Users;
use wiki::Wiki;

const ACQUIRE_TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Clone)]
pub struct Cloud {
    pub agents: Agents,
    pub backups: Backups,
    pub calendars: Calendars,
    pub chat: Chat,
    pub calls: Calls,
    pub collections: Collections,
    pub contacts: Contacts,
    pub editing: Editing,
    pub files: Files,
    pub groups: Groups,
    pub home: home::Home,
    pub iam: Iam,
    pub identity: Identity,
    pub instance: instance::Instance,
    pub profiles: profile::Profiles,
    pub jobs: Jobs,
    pub locks: Locks,
    pub mail: Mail,
    pub notifications: notifications::Notifications,
    pub projects: projects::Projects,
    pub properties: Properties,
    pub search: search::Search,
    pub settings: Settings,
    pub shares: Shares,
    pub teams: Teams,
    pub tokens: Tokens,
    pub transfers: transfers::Transfers,
    pub uploads: Uploads,
    pub users: Users,
    pub wiki: Wiki,
    pub db: PgPool,
}

#[derive(Clone, Debug)]
pub struct CloudConfig {
    pub database_url: String,
    pub data: PathBuf,
    pub max_connections: u32,
}

impl Cloud {
    pub async fn open(config: &CloudConfig) -> Result<Self> {
        let mut migrating = PgConnection::connect(&config.database_url).await?;
        sqlx::migrate!().run(&mut migrating).await?;
        migrating.close().await?;
        let db = PgPoolOptions::new()
            .max_connections(config.max_connections)
            .acquire_timeout(ACQUIRE_TIMEOUT)
            .after_connect(|connection, _| {
                Box::pin(async move {
                    sqlx::query("SELECT set_config('statement_timeout', '30s', false), set_config('lock_timeout', '15s', false)")
                        .execute(connection)
                        .await?;
                    Ok(())
                })
            })
            .connect(&config.database_url)
            .await?;
        let cloud = Self::with_pool(db, &config.data)?;
        security_overview::load_password_policy(&cloud.settings).await?;
        Ok(cloud)
    }

    pub fn with_pool(db: PgPool, data: &Path) -> Result<Self> {
        std::fs::create_dir_all(data)?;
        let blobs = Arc::new(Blobs::open(data)?.with_registry(db.clone()));
        let settings = Settings::new(db.clone());
        let iam = Iam::new(db.clone(), Audit::new(db.clone(), settings.clone()));
        let files = Files::new(db.clone(), Arc::clone(&blobs), iam.clone());
        let backups = Backups::new(db.clone(), Arc::clone(&blobs), data.to_path_buf());
        let users = Users::new(db.clone(), files.gate().clone());
        auth_events::listen(db.clone(), users.clone());
        let identity = Identity::new(db.clone(), settings.clone(), users.clone());

        let notifications = notifications::Notifications::new(db.clone());
        let wiki = Wiki::new(
            db.clone(),
            notifications.clone(),
            iam.clone(),
            Arc::clone(&blobs),
        );
        let search = search::Search::new(
            db.clone(),
            files.clone(),
            settings.clone(),
            identity.audit.clone(),
        );

        Ok(Self {
            agents: Agents::new(db.clone(), files.clone()),
            backups,
            calendars: calendars_of(&db, &iam, &notifications),
            chat: Chat::new(db.clone(), Arc::clone(&blobs)),
            calls: Calls::new(db.clone(), iam.clone()),
            collections: Collections::new(db.clone(), iam.clone()),
            contacts: Contacts::new(Collections::new(db.clone(), iam.clone())),
            groups: Groups::new(db.clone()),
            home: home_of(&db, &files, &iam, &identity, &wiki, &users, &notifications),
            instance: instance::Instance::new(
                db.clone(),
                settings.clone(),
                iam.clone(),
                identity.audit.clone(),
            ),
            iam: iam.clone(),
            profiles: profile::Profiles::new(db.clone(), users.clone()),
            identity,
            jobs: Jobs::new(db.clone()),
            locks: Locks::new(db.clone()),
            mail: Mail::new(db.clone(), files.clone()),
            notifications,
            projects: projects::Projects::new(db.clone(), files.clone(), iam.clone()),
            properties: Properties::new(db.clone()),
            search,
            settings,
            shares: Shares::new(db.clone(), files.clone(), iam.clone()),
            teams: Teams::new(db.clone(), files.clone()),
            transfers: transfers::Transfers::default(),
            tokens: Tokens::new(db.clone(), users.clone()),
            uploads: Uploads::open(data.join("uploads"), blobs)?,
            editing: Editing::new(db.clone(), files.clone(), iam.clone()),
            files,
            users,
            wiki,
            db,
        })
    }
}

fn home_of(
    db: &PgPool,
    files: &Files,
    iam: &Iam,
    identity: &Identity,
    wiki: &Wiki,
    users: &Users,
    notifications: &notifications::Notifications,
) -> home::Home {
    home::Home::new(
        db.clone(),
        files.clone(),
        calendars_of(db, iam, notifications),
        identity.notices.clone(),
        wiki.clone(),
        users.clone(),
    )
}

fn calendars_of(db: &PgPool, iam: &Iam, notifications: &notifications::Notifications) -> Calendars {
    Calendars::new(
        Collections::new(db.clone(), iam.clone()),
        notifications.clone(),
    )
}
