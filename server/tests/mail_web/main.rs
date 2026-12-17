#![expect(dead_code, clippy::expect_used)]

#[path = "../support/mod.rs"]
mod support;

mod attachments;
mod folders;
mod isolation;
mod labels;
mod reading;
mod rules;
mod settings;
mod world;
mod writing;
