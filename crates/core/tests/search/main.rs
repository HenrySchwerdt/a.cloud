#![expect(dead_code, clippy::expect_used, clippy::unwrap_used)]

#[path = "../it/common.rs"]
mod common;

mod embeddings;
mod kit;
mod latency;
mod operators;
mod outbox;
mod permissions;
mod ranking;
mod revocation;
