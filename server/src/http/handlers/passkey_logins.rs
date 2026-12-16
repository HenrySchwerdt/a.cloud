use acloud_core::Cloud;
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::ValidRequest;
use webauthn_rs::prelude::{PublicKeyCredential, RequestChallengeResponse};

use crate::http::{Failure, Result};
use crate::identity::challenge::{self, PENDING_KEY};
use crate::identity::login::{Arrival, SignIn, sign_in};
use crate::identity::webauthn;
use crate::support::Account;

const OPTIONS_LIMIT: Limit = Limit::per_minute(10);

#[laravel::input]
#[validate(anyone)]
pub struct LoginName {
    #[validate(required.message("required"), max_length(254).message("max_length::max"))]
    login: String,
}

pub async fn challenge_options(
    session: Session,
    cloud: Inject<Cloud>,
) -> Result<Json<RequestChallengeResponse>> {
    let Some(pending) = challenge::current(&session) else {
        return Err(Failure::invalid("passkey", "passkey_unavailable"));
    };

    options_for(pending.user_id, &session, &cloud).await
}

pub async fn challenge_finish(
    auth: Auth<Account>,
    session: Session,
    cloud: Inject<Cloud>,
    request: Request,
) -> Result<Redirect> {
    let Some(pending) = challenge::current(&session) else {
        return Ok(Redirect::to("/login"));
    };
    if let Err(error) = verify(&session, &cloud, pending.user_id, &request).await {
        refuse(&cloud, &request, pending.user_id).await;
        return Err(error);
    }
    session.forget(PENDING_KEY);
    let account = Account::from(cloud.users.credentials(pending.user_id).await?);
    let method = format!("{}+passkey", pending.method);
    let sign = SignIn {
        account: &account,
        method: &method,
        remember: pending.remember,
        sso: None,
    };
    sign_in(&auth, &session, &cloud, &Arrival::of(&request), sign).await?;

    Ok(crate::identity::login::landing(&session))
}

pub async fn login_options(
    session: Session,
    cloud: Inject<Cloud>,
    input: ValidRequest<LoginName>,
) -> Result<Json<serde_json::Value>> {
    let key = format!(
        "passkey:{}|{}",
        input.login.to_lowercase(),
        input.request().ip()
    );
    if rate_limit::attempt(&key, OPTIONS_LIMIT).await?.is_err() {
        return Err(Failure::invalid("login", "throttled"));
    }
    let decoy = || {
        webauthn::decoy_challenge(&input.login)
            .map(Json)
            .map_err(webauthn::failure)
    };
    let user = cloud
        .users
        .credentials_for_login(&input.login)
        .await?
        .map(|credentials| credentials.user);
    let Some(user) = user.filter(|user| !user.is_disabled) else {
        return decoy();
    };
    if !user.is_admin && cloud.identity.policy.is_sso_only().await? {
        return decoy();
    }
    let rows = cloud.identity.passkeys.list(user.id).await?;
    let keys = webauthn::parse_credentials(&rows);
    if keys.is_empty() {
        return decoy();
    }
    let challenge =
        webauthn::start_authentication(user.id, &keys, &session).map_err(webauthn::failure)?;
    let value = serde_json::to_value(challenge).map_err(|error| laravel::Error::new(500, error))?;

    Ok(Json(value))
}

pub async fn login_finish(
    auth: Auth<Account>,
    session: Session,
    cloud: Inject<Cloud>,
    request: Request,
) -> Result<Redirect> {
    let Some(held_user) = session
        .get::<webauthn::Held>(webauthn::AUTHENTICATION_KEY)
        .map(|held| held.user_id)
    else {
        return Err(Failure::invalid("passkey", "passkey_invalid"));
    };
    if let Err(error) = verify(&session, &cloud, held_user, &request).await {
        refuse(&cloud, &request, held_user).await;
        return Err(error);
    }
    let account = Account::from(cloud.users.credentials(held_user).await?);
    let sign = SignIn {
        account: &account,
        method: "passkey",
        remember: false,
        sso: None,
    };
    sign_in(&auth, &session, &cloud, &Arrival::of(&request), sign).await?;

    Ok(crate::identity::login::landing(&session))
}

async fn refuse(cloud: &Cloud, request: &Request, user_id: i64) {
    if let Ok(user) = cloud.users.find(user_id).await {
        crate::identity::login::refused(
            cloud,
            &Arrival::of(request),
            &user.username,
            "passkey",
            "passkey_invalid",
        )
        .await;
    }
}

async fn options_for(
    user_id: i64,
    session: &Session,
    cloud: &Cloud,
) -> Result<Json<RequestChallengeResponse>> {
    let rows = cloud.identity.passkeys.list(user_id).await?;
    let keys = webauthn::parse_credentials(&rows);
    if keys.is_empty() {
        return Err(Failure::invalid("passkey", "passkey_unavailable"));
    }
    let challenge =
        webauthn::start_authentication(user_id, &keys, session).map_err(webauthn::failure)?;

    Ok(Json(challenge))
}

pub(super) async fn verify(
    session: &Session,
    cloud: &Cloud,
    user_id: i64,
    request: &Request,
) -> Result<()> {
    let invalid = || Failure::invalid("passkey", "passkey_invalid");
    let held = webauthn::take_authentication(session).map_err(|_| invalid())?;
    if held.user_id != user_id {
        return Err(invalid());
    }
    let credential: PublicKeyCredential = webauthn::body(request).map_err(|_| invalid())?;
    let rows = cloud.identity.passkeys.list(user_id).await?;
    let mut keys = webauthn::parse_credentials(&rows);
    let used =
        webauthn::finish_authentication(&credential, &held, &mut keys).map_err(|_| invalid())?;
    let key = keys.iter().find(|key| *key.cred_id() == used);
    if let Some(key) = key {
        let stored = webauthn::serialize(key).map_err(|error| laravel::Error::new(500, error))?;
        cloud
            .identity
            .passkeys
            .record_use(user_id, &used, &stored)
            .await?;
    }

    Ok(())
}
