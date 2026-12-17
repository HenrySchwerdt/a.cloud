#![expect(clippy::expect_used)]

#[path = "../support/mod.rs"]
mod support;

mod catalogue;
mod deletion;
mod events;
mod export;
mod real_login;
mod sessions;
