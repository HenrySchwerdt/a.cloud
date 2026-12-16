#![expect(clippy::expect_used)]

#[path = "../support/mod.rs"]
mod support;

mod deletion;
mod events;
mod real_login;
mod sessions;
