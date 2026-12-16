use acloud_core::users::{Credentials, User};
use laravel::auth::Authenticatable;
use laravel::hash::PasswordHash;

#[derive(Clone, Debug)]
pub struct Account {
    pub user: User,
    password: PasswordHash,
    remember_token: Option<String>,
}

impl From<Credentials> for Account {
    fn from(credentials: Credentials) -> Self {
        Self {
            user: credentials.user,
            password: PasswordHash(credentials.password),
            remember_token: credentials.remember_token,
        }
    }
}

impl Authenticatable for Account {
    type Id = i64;

    const LOGIN_FIELD: &'static str = "login";

    fn auth_id(&self) -> i64 {
        self.user.id
    }

    fn auth_password(&self) -> Option<&PasswordHash> {
        Some(&self.password).filter(|hash| hash.0 != acloud_core::users::NO_PASSWORD)
    }

    fn remember_token(&self) -> Option<&str> {
        self.remember_token.as_deref()
    }
}
