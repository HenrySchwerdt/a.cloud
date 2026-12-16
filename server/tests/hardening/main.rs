#![expect(dead_code, clippy::expect_used)]

#[path = "../support/mod.rs"]
mod support;

mod discovery;
mod logins;
mod sso_link;
mod throttling;
