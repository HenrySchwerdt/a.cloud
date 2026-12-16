#![expect(clippy::unwrap_used, clippy::expect_used)]

mod client;
mod flags_search;
mod hygiene;
mod limits;
mod mailboxes;
mod messages;
mod protocol_cases;
mod session;
mod session_limits;
mod session_revocation;
mod strict;
mod support;
mod sync;
mod sync_state;
mod sync_transfer;
