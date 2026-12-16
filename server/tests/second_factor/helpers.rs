use acloud_core::Cloud;
use app::identity::totp;
use laravel::Application;
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use serde_json::{Value, json};

use crate::support;

pub const ISSUER: &str = "a.cloud";

pub fn code_for(secret: &str, username: &str, offset: i64) -> String {
    let clock = totp::totp(secret, ISSUER, username).expect("totp");
    let now = u64::try_from(acloud_core::secret::unix_now() + offset).expect("time");

    clock.generate(now).to_string()
}

pub struct Enrolled {
    pub secret: String,
    pub codes: Vec<String>,
    pub session: TestResponse,
}

pub async fn enrol(app: &Application, account: &app::support::Account) -> Enrolled {
    let login = password_login(app, &account.user.username).await;
    let setup = app
        .post("/account/security/totp")
        .with_cookies_from(&login)
        .json(json!({}))
        .await;
    setup.assert_ok();
    let body: Value = setup.json();
    let secret = body["secret"].as_str().expect("secret").to_owned();
    let code = code_for(&secret, &account.user.username, -30);
    let confirmed = app
        .put("/account/security/totp")
        .with_cookies_from(&login)
        .json(json!({ "code": code }))
        .await;
    confirmed.assert_ok();
    let codes = confirmed.json()["codes"]
        .as_array()
        .expect("codes")
        .iter()
        .filter_map(|value| value.as_str().map(str::to_owned))
        .collect();

    Enrolled {
        secret,
        codes,
        session: confirmed,
    }
}

pub async fn password_login(app: &Application, login: &str) -> TestResponse {
    app.post("/login")
        .form([("login", login), ("password", support::PASSWORD)])
        .await
}

pub async fn cloud(app: &Application) -> laravel::prelude::Inject<Cloud> {
    app.resolve::<Cloud>().await
}

pub async fn stale_session(app: &Application, login: &TestResponse) -> TestResponse {
    app.get("/account/security")
        .with_cookies_from(login)
        .with_session(json!({ "identity": { "confirmed": 1 } }))
        .await
}
