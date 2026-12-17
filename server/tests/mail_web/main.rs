#![expect(dead_code, clippy::expect_used)]

#[path = "../support/mod.rs"]
mod support;

mod folders;
mod isolation;
mod reading;
mod world;
mod writing;
