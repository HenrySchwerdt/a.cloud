use acloud_core::chat::NewDevice;
use acloud_core::identity::Outcome;
use axum::Json;
use axum::extract::State;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::audit::Entry;
use crate::error::{ApiError, ApiResult};
use crate::extract::{Address, JsonBody, Session};
use crate::ids;
use crate::limits::Bucket;
use crate::state::Matrix;

const TOKEN_LOGIN: &str = "m.login.token";
const PASSWORD_LOGIN: &str = "m.login.password";

#[derive(Deserialize)]
pub struct LoginBody {
    #[serde(rename = "type")]
    kind: String,
    identifier: Option<Value>,
    user: Option<String>,
    password: Option<String>,
    token: Option<String>,
    device_id: Option<String>,
    initial_device_display_name: Option<String>,
}

pub async fn flows() -> Json<Value> {
    Json(json!({ "flows": [{ "type": PASSWORD_LOGIN }, { "type": TOKEN_LOGIN }] }))
}

fn login_name(body: &LoginBody, server: &str) -> Option<String> {
    let raw = body
        .identifier
        .as_ref()
        .filter(|identifier| identifier.get("type").and_then(Value::as_str) == Some("m.id.user"))
        .and_then(|identifier| identifier.get("user"))
        .and_then(Value::as_str)
        .map(str::to_owned)
        .or_else(|| body.user.clone())?;
    if raw.starts_with('@') {
        ids::local_username(&raw, server)
    } else {
        Some(raw)
    }
}

struct Attempt<'a> {
    matrix: &'a Matrix,
    address: &'a str,
    login: &'a str,
}

impl Attempt<'_> {
    async fn refuse(&self, reason: &str, message: &str) -> ApiError {
        self.matrix
            .limits
            .fail(Bucket::Login, &format!("ip:{}", self.address));
        self.matrix
            .limits
            .fail(Bucket::Login, &format!("name:{}", self.login));
        self.matrix
            .audit(Entry {
                actor_id: None,
                actor_name: self.login,
                action: "chat.login",
                outcome: Outcome::Fail,
                object_type: "user",
                object_id: self.login,
                address: self.address,
                details: &[("reason", reason)],
            })
            .await;
        ApiError::forbidden(message)
    }
}

async fn password_user(matrix: &Matrix, attempt: &Attempt<'_>, body: &LoginBody) -> ApiResult<i64> {
    let password = body
        .password
        .as_deref()
        .ok_or_else(|| ApiError::missing_param("Missing password"))?;
    let invalid = "Invalid username or password";
    let user = match matrix
        .cloud
        .users
        .verify_password(attempt.login, password)
        .await
    {
        Ok(user) => user,
        Err(acloud_core::Error::Unauthorized) => {
            return Err(attempt.refuse("password", invalid).await);
        }
        Err(error) => return Err(error.into()),
    };
    if matrix.cloud.identity.factors.has_factor(user.id).await? {
        return Err(attempt
            .refuse(
                "second_factor",
                "This account uses a second factor. Sign in on the web and continue with a login token.",
            )
            .await);
    }
    Ok(user.id)
}

pub async fn login(
    State(matrix): State<Matrix>,
    Address(address): Address,
    JsonBody(body): JsonBody<LoginBody>,
) -> ApiResult {
    let server = matrix.server_name().await?;
    let claimed = login_name(&body, &server).unwrap_or_default();
    matrix.limits.hit(Bucket::Login, &format!("ip:{address}"))?;
    if matrix
        .limits
        .is_blocked(Bucket::Login, &format!("name:{claimed}"))
    {
        return Err(ApiError::limited(60_000));
    }
    let attempt = Attempt {
        matrix: &matrix,
        address: &address,
        login: &claimed,
    };
    let user_id = match body.kind.as_str() {
        PASSWORD_LOGIN => password_user(&matrix, &attempt, &body).await?,
        TOKEN_LOGIN => {
            let token = body
                .token
                .as_deref()
                .ok_or_else(|| ApiError::missing_param("Missing token"))?;
            match matrix.cloud.chat.redeem_login_token(token).await {
                Ok(user_id) => user_id,
                Err(acloud_core::Error::Unauthorized) => {
                    return Err(attempt.refuse("token", "Invalid login token").await);
                }
                Err(error) => return Err(error.into()),
            }
        }
        _ => {
            return Err(ApiError::new(
                axum::http::StatusCode::BAD_REQUEST,
                "M_UNKNOWN",
                "Unknown login type",
            ));
        }
    };
    finish(&matrix, user_id, &body, &address, &server).await
}

async fn finish(
    matrix: &Matrix,
    user_id: i64,
    body: &LoginBody,
    address: &str,
    server: &str,
) -> ApiResult {
    let user = matrix.cloud.users.find(user_id).await?;
    let localpart = ids::localpart_of(&user.username);
    if !ids::is_valid_localpart(&localpart) {
        return Err(ApiError::forbidden(
            "This account name cannot be used as a Matrix user id",
        ));
    }
    let (device, token) = matrix
        .cloud
        .chat
        .create_device(&NewDevice {
            user_id,
            device_id: body.device_id.as_deref(),
            display_name: body.initial_device_display_name.as_deref().unwrap_or(""),
            ip: address,
        })
        .await?;
    matrix
        .audit(Entry {
            actor_id: Some(user_id),
            actor_name: &user.username,
            action: "chat.login",
            outcome: Outcome::Ok,
            object_type: "chat_device",
            object_id: &device.device_id,
            address,
            details: &[("method", body.kind.as_str())],
        })
        .await;
    Ok(Json(json!({
        "user_id": ids::mxid(&localpart, server),
        "access_token": token,
        "device_id": device.device_id,
        "home_server": server,
    })))
}

pub async fn logout(State(matrix): State<Matrix>, session: Session) -> ApiResult {
    matrix
        .cloud
        .chat
        .delete_device(session.user_id, &session.device_id)
        .await?;
    matrix
        .audit_session(
            &session,
            "chat.logout",
            "chat_device",
            &session.device_id,
            &[],
        )
        .await;
    Ok(Json(json!({})))
}

pub async fn logout_all(State(matrix): State<Matrix>, session: Session) -> ApiResult {
    matrix
        .cloud
        .chat
        .kill_devices(session.user_id, None)
        .await?;
    matrix
        .audit_session(&session, "chat.logout_all", "user", &session.username, &[])
        .await;
    Ok(Json(json!({})))
}

pub async fn whoami(session: Session) -> Json<Value> {
    Json(json!({
        "user_id": session.mxid,
        "device_id": session.device_id,
        "is_guest": false,
    }))
}
