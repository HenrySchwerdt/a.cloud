use axum::body::Bytes;
use axum::extract::{FromRequest, FromRequestParts, Request};
use axum::http::header;
use axum::http::request::Parts;
use serde::de::DeserializeOwned;
use serde_json::Value;

use crate::error::ApiError;
use crate::ids;
use crate::state::Matrix;

#[derive(Clone, Debug)]
pub struct ClientAddress(pub String);

#[derive(Clone, Debug)]
pub struct Session {
    pub user_id: i64,
    pub device_id: String,
    pub username: String,
    pub mxid: String,
    pub address: String,
    pub token: String,
}

pub struct JsonBody<T>(pub T);

fn token_of(parts: &Parts) -> Option<String> {
    if let Some(value) = parts
        .headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
    {
        let (scheme, secret) = value.split_once(' ')?;
        return scheme
            .eq_ignore_ascii_case("bearer")
            .then(|| secret.trim().to_owned());
    }
    parts
        .uri
        .query()?
        .split('&')
        .find_map(|pair| pair.strip_prefix("access_token="))
        .map(ids::percent_decode)
}

pub fn address_of(parts: &Parts) -> String {
    parts
        .extensions
        .get::<ClientAddress>()
        .map_or_else(|| "unknown".to_owned(), |found| found.0.clone())
}

impl FromRequestParts<Matrix> for Session {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &Matrix) -> Result<Self, ApiError> {
        let token = token_of(parts).ok_or_else(ApiError::missing_token)?;
        let found = state
            .cloud
            .chat
            .authenticate_device(&token)
            .await?
            .ok_or_else(ApiError::unknown_token)?;
        let user = state.cloud.users.find(found.user_id).await?;
        let server = state.server_name().await?;
        let username = ids::localpart_of(&user.username);
        Ok(Self {
            user_id: found.user_id,
            device_id: found.device_id,
            mxid: ids::mxid(&username, &server),
            username,
            address: address_of(parts),
            token,
        })
    }
}

pub struct Address(pub String);

impl FromRequestParts<Matrix> for Address {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, _: &Matrix) -> Result<Self, ApiError> {
        Ok(Self(address_of(parts)))
    }
}

impl<T: DeserializeOwned> FromRequest<Matrix> for JsonBody<T> {
    type Rejection = ApiError;

    async fn from_request(request: Request, state: &Matrix) -> Result<Self, ApiError> {
        let bytes = Bytes::from_request(request, state)
            .await
            .map_err(|_| ApiError::too_large("The request body is too large"))?;
        let text: &[u8] = if bytes.iter().all(u8::is_ascii_whitespace) {
            b"{}"
        } else {
            &bytes
        };
        let value: Value = serde_json::from_slice(text)
            .map_err(|error| ApiError::not_json(format!("Content not JSON: {error}")))?;
        serde_json::from_value(value)
            .map(Self)
            .map_err(|error| ApiError::bad_json(error.to_string()))
    }
}
