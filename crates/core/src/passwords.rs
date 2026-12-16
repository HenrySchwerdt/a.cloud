use crate::{Error, Result};

const BCRYPT_COST: u32 = 12;
pub const MIN_PASSWORD_LENGTH: usize = 10;
const MAX_BCRYPT_BYTES: usize = 72;

pub(crate) async fn verify_hash(password: String, hash: String) -> Result<bool> {
    if !hash.starts_with("$2") {
        return Ok(false);
    }
    Ok(
        tokio::task::spawn_blocking(move || bcrypt::verify(password, &hash))
            .await
            .map_err(|_| Error::WorkerStopped)??,
    )
}

pub(crate) async fn hash_password(password: String) -> Result<String> {
    if password.chars().count() < MIN_PASSWORD_LENGTH {
        return Err(Error::invalid(
            "password",
            format!("use at least {MIN_PASSWORD_LENGTH} characters"),
        ));
    }
    if password.len() > MAX_BCRYPT_BYTES {
        return Err(Error::invalid(
            "password",
            format!("use at most {MAX_BCRYPT_BYTES} bytes"),
        ));
    }
    Ok(
        tokio::task::spawn_blocking(move || bcrypt::hash(password, BCRYPT_COST))
            .await
            .map_err(|_| Error::WorkerStopped)??,
    )
}
