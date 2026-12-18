#![expect(clippy::unwrap_used)]

mod client;
mod support;

mod smtp_auth;
mod smtp_data;
mod smtp_framing;
mod smtp_fuzz;
mod smtp_outbound;
mod smtp_relay;
mod smtp_setup;
mod smtp_smarthost;
mod smtp_sts;
mod smtp_submission;
mod smtp_tls;
