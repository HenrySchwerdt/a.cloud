#![expect(clippy::expect_used)]

#[path = "../support/mod.rs"]
mod support;

mod confirmation;
mod enrol;
mod helpers;
mod login;
mod passkeys;
mod policy;
mod privacy;
mod protocols;
