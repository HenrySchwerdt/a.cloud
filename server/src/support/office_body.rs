use axum::body::Bytes;
use serde::de::DeserializeOwned;

use crate::http::{Failure, Result};

pub fn parse<T: DeserializeOwned>(body: &Bytes) -> Result<T> {
    serde_json::from_slice(body).map_err(|error| {
        tracing::warn!(%error, "an office request body was refused");
        Failure::invalid("body", "invalid_body")
    })
}

pub fn require_revision(revision: &str) -> Result<()> {
    if revision.is_empty() || revision.len() > 200 {
        return Err(Failure::invalid("revision", "required"));
    }
    Ok(())
}
