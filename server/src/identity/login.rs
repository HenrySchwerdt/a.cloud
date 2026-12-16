use acloud_core::Cloud;
use acloud_core::identity::{NewLoginSession, Outcome, SsoSession};
use laravel::auth::Auth;
use laravel::prelude::*;

use crate::identity::audit::{Actor, Object, record};
use crate::support::Account;

pub const DEVICE_KEY: &str = "device";
pub const PENDING_LINK_KEY: &str = "sso.link";
pub const ERROR_KEY: &str = "sso_error";

pub struct Arrival {
    pub ip: String,
    pub user_agent: String,
}

impl Arrival {
    pub fn of(request: &Request) -> Self {
        Self {
            ip: request.ip().to_string(),
            user_agent: request.header("user-agent").unwrap_or_default().to_owned(),
        }
    }
}

pub struct SignIn<'a> {
    pub account: &'a Account,
    pub method: &'a str,
    pub remember: bool,
    pub sso: Option<SsoSession>,
}

pub async fn sign_in(
    auth: &Auth<Account>,
    session: &Session,
    cloud: &Cloud,
    arrival: &Arrival,
    sign_in: SignIn<'_>,
) -> laravel::Result<()> {
    let user = &sign_in.account.user;
    forget_foreign_link(session, user.id);
    auth.login(sign_in.account)
        .remember(sign_in.remember)
        .await?;
    bind(
        session,
        cloud,
        arrival,
        user.id,
        sign_in.method,
        sign_in.sso,
    )
    .await?;
    let actor = Actor::known(user.id, &user.username);
    let object = Object::user(user.id, &user.username);
    let details = [("method", sign_in.method)];
    record(
        cloud,
        arrival,
        actor,
        "auth.login",
        Outcome::Ok,
        object,
        &details,
    )
    .await;
    notice_new_device(cloud, arrival, user.id).await;
    super::confirm::mark(session);

    Ok(())
}

pub async fn renew(
    auth: &Auth<Account>,
    session: &Session,
    cloud: &Cloud,
    arrival: &Arrival,
    user_id: i64,
) -> laravel::Result<()> {
    let renewed = cloud.users.credentials(user_id).await?;
    auth.login(&Account::from(renewed)).await?;
    bind(session, cloud, arrival, user_id, "session", None).await?;
    super::confirm::mark(session);

    Ok(())
}

pub fn forget_foreign_link(session: &Session, user_id: i64) {
    let pending = session.get::<(i64, acloud_core::identity::SsoClaims, i64)>(PENDING_LINK_KEY);
    if pending.is_some_and(|(_, _, owner)| owner != user_id) {
        session.forget(PENDING_LINK_KEY);
    }
}

async fn notice_new_device(cloud: &Cloud, arrival: &Arrival, user_id: i64) {
    let is_new = cloud
        .identity
        .devices
        .is_new(user_id, &arrival.user_agent)
        .await;
    if is_new.unwrap_or(false) {
        let message = serde_json::json!({
            "userAgent": arrival.user_agent.chars().take(200).collect::<String>(),
            "address": arrival.ip,
        })
        .to_string();
        if let Err(error) = cloud
            .identity
            .notices
            .create(user_id, "new_device", &message)
            .await
        {
            tracing::error!(%error, "the new device notice could not be stored");
        }
    }
}

pub async fn refused(cloud: &Cloud, arrival: &Arrival, login: &str, method: &str, reason: &str) {
    let known = cloud
        .users
        .credentials_for_login(login)
        .await
        .ok()
        .flatten();
    let (actor, object) = match &known {
        Some(found) => (
            Actor::known(found.user.id, &found.user.username),
            Object::user(found.user.id, &found.user.username),
        ),
        None => (Actor::unknown(), Object::none()),
    };
    let details = [("method", method), ("reason", reason)];
    record(
        cloud,
        arrival,
        actor,
        "auth.login",
        Outcome::Fail,
        object,
        &details,
    )
    .await;
}

pub async fn bind(
    session: &Session,
    cloud: &Cloud,
    arrival: &Arrival,
    user_id: i64,
    method: &str,
    sso: Option<SsoSession>,
) -> laravel::Result<()> {
    let token = cloud
        .identity
        .sessions
        .create(NewLoginSession {
            user_id,
            method: method.to_owned(),
            ip: arrival.ip.clone(),
            user_agent: arrival.user_agent.clone(),
            sso,
        })
        .await?;
    session.put(DEVICE_KEY, token);
    Ok(())
}

pub fn landing(session: &Session) -> Redirect {
    if session.has(PENDING_LINK_KEY) {
        return Redirect::to("/account/sso/confirm");
    }
    Redirect::intended(crate::http::handlers::folders::index, ())
}
