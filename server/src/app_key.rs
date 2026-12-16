use std::io::{ErrorKind, Write};
use std::os::unix::fs::OpenOptionsExt;
use std::path::Path;

use laravel::crypt::{Cipher, Encrypter};

const KEY_FILE: &str = "app.key";
const KEY_MODE: u32 = 0o600;

#[derive(Debug, thiserror::Error)]
pub enum AppKeyError {
    #[error("APP_KEY is not a valid base64:... key for AES-256-CBC: {0}")]
    Invalid(String),
    #[error("the key file {path} is not usable: {reason}")]
    File { path: String, reason: String },
}

pub fn resolve(configured: Option<&str>, data_dir: &Path) -> Result<String, AppKeyError> {
    let key = match configured {
        Some(key) => key.to_owned(),
        None => load_or_create(data_dir)?,
    };
    Encrypter::new(key.as_bytes(), Cipher::Aes256Cbc)
        .map_err(|error| AppKeyError::Invalid(error.to_string()))?;
    Ok(key)
}

fn load_or_create(data_dir: &Path) -> Result<String, AppKeyError> {
    let path = data_dir.join(KEY_FILE);
    let failure = |error: std::io::Error| AppKeyError::File {
        path: path.display().to_string(),
        reason: error.to_string(),
    };
    std::fs::create_dir_all(data_dir).map_err(failure)?;
    match read_key(&path) {
        Ok(key) => return Ok(key),
        Err(error) if error.kind() != ErrorKind::NotFound => return Err(failure(error)),
        Err(_) => {}
    }
    let fresh = Encrypter::generate_key(Cipher::Aes256Cbc);
    match write_new(&path, &fresh) {
        Ok(()) => Ok(fresh),
        Err(error) if error.kind() == ErrorKind::AlreadyExists => read_key(&path).map_err(failure),
        Err(error) => Err(failure(error)),
    }
}

fn read_key(path: &Path) -> std::io::Result<String> {
    Ok(std::fs::read_to_string(path)?.trim().to_owned())
}

fn write_new(path: &Path, key: &str) -> std::io::Result<()> {
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(KEY_MODE)
        .open(path)?;
    file.write_all(key.as_bytes())?;
    file.sync_all()
}

#[cfg(test)]
mod tests {
    use std::os::unix::fs::PermissionsExt;

    use super::*;

    #[test]
    fn generates_once_and_keeps_the_key_private() {
        let directory = tempfile::tempdir().expect("tempdir");

        let first = resolve(None, directory.path()).expect("generate");
        let second = resolve(None, directory.path()).expect("reload");

        assert_eq!(first, second);
        let mode = std::fs::metadata(directory.path().join("app.key"))
            .expect("metadata")
            .permissions()
            .mode();
        assert_eq!(mode & 0o777, 0o600);
    }

    #[test]
    fn rejects_a_malformed_configured_key() {
        let directory = tempfile::tempdir().expect("tempdir");

        assert!(matches!(
            resolve(Some("not-a-key"), directory.path()),
            Err(AppKeyError::Invalid(_))
        ));
    }
}
