use std::time::Duration;

pub const MAX_LINE_BYTES: usize = 4096;
pub const MAX_HEADER_BYTES: usize = 256 * 1024;
pub const MAX_HEADER_FIELDS: usize = 1000;
pub const MAX_RECEIVED_HEADERS: usize = 50;
pub const MAX_ADDRESS_BYTES: usize = 256;

#[derive(Clone, Debug)]
pub struct Limits {
    pub max_message_bytes: usize,
    pub max_recipients: usize,
    pub max_messages: usize,
    pub max_failed_rcpt: usize,
    pub rcpt_failure_delay: Duration,
    pub max_auth_failures: usize,
    pub auth_failure_delay: Duration,
    pub greeting_timeout: Duration,
    pub command_timeout: Duration,
    pub data_timeout: Duration,
    pub tls_timeout: Duration,
    pub write_timeout: Duration,
    pub max_session: Duration,
    pub max_session_bytes: u64,
    pub max_connections: usize,
    pub max_per_ip: usize,
    pub abuse_per_day: usize,
    pub ban: Duration,
}

impl Limits {
    pub fn inbound() -> Self {
        Self {
            max_message_bytes: 50 * 1024 * 1024,
            max_recipients: 100,
            max_messages: 10,
            max_failed_rcpt: 5,
            rcpt_failure_delay: Duration::from_secs(5),
            max_auth_failures: 3,
            auth_failure_delay: Duration::from_secs(5),
            greeting_timeout: Duration::from_secs(30),
            command_timeout: Duration::from_secs(300),
            data_timeout: Duration::from_secs(180),
            tls_timeout: Duration::from_secs(30),
            write_timeout: Duration::from_secs(30),
            max_session: Duration::from_secs(600),
            max_session_bytes: 250 * 1024 * 1024,
            max_connections: 200,
            max_per_ip: 10,
            abuse_per_day: 20,
            ban: Duration::from_secs(3600),
        }
    }

    pub fn submission() -> Self {
        Self {
            max_messages: 50,
            max_session: Duration::from_secs(3600),
            max_connections: 100,
            ..Self::inbound()
        }
    }
}
