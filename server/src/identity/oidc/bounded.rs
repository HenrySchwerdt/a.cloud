use futures_util::StreamExt;
use laravel::http::client::StreamedResponse;
use serde::de::DeserializeOwned;

use super::OidcError;

pub const MAX_BODY: usize = 1 << 20;

pub struct Bounded {
    status: u16,
    successful: bool,
    bytes: Vec<u8>,
}

impl Bounded {
    pub const fn status(&self) -> u16 {
        self.status
    }

    pub const fn successful(&self) -> bool {
        self.successful
    }

    pub fn json<T: DeserializeOwned>(&self) -> serde_json::Result<T> {
        serde_json::from_slice(&self.bytes)
    }
}

pub async fn read(response: StreamedResponse, what: &str) -> Result<Bounded, OidcError> {
    let status = response.status().as_u16();
    let successful = response.successful();
    let announced = response
        .header("content-length")
        .and_then(|length| length.parse::<usize>().ok());
    if announced.is_some_and(|length| length > MAX_BODY) {
        return Err(too_large(what));
    }
    let mut bytes = Vec::new();
    let mut chunks = response.chunks();
    while let Some(chunk) = chunks.next().await {
        let chunk = chunk.map_err(|error| OidcError::Provider(format!("{what}: {error}")))?;
        if bytes.len() + chunk.len() > MAX_BODY {
            return Err(too_large(what));
        }
        bytes.extend_from_slice(&chunk);
    }

    Ok(Bounded {
        status,
        successful,
        bytes,
    })
}

fn too_large(what: &str) -> OidcError {
    OidcError::Provider(format!("{what} is too large"))
}
