use std::time::Duration;

#[derive(Clone, Debug)]
pub struct Limits {
    pub request_bytes: usize,
    pub unauthenticated_request_bytes: usize,
    pub argument_bytes: usize,
    pub unauthenticated_literal_bytes: usize,
    pub non_synchronising_literal_bytes: usize,
    pub message_bytes: usize,
    pub messages_per_command: usize,
    pub messages_per_copy: usize,
    pub search_depth: usize,
    pub set_ranges: usize,
    pub fetch_items: usize,
    pub search_criteria: usize,
    pub flags: usize,
    pub flag_bytes: usize,
    pub header_names: usize,
    pub id_parameters: usize,
    pub id_bytes: usize,
    pub known_uid_ranges: usize,
    pub subscriptions: usize,
    pub unauthenticated_timeout: Duration,
    pub authenticated_timeout: Duration,
    pub idle_timeout: Duration,
    pub read_timeout: Duration,
    pub write_timeout: Duration,
    pub revocation_interval: Duration,
    pub revocation_safety: Duration,
    pub auth_failures: u32,
    pub auth_failure_delay: Duration,
    pub connections_per_ip: usize,
    pub connections_per_user: usize,
    pub requests_per_minute: u32,
    pub literal_memory_bytes: usize,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            request_bytes: 64 * 1024,
            unauthenticated_request_bytes: 8 * 1024,
            argument_bytes: 8000,
            unauthenticated_literal_bytes: 256,
            non_synchronising_literal_bytes: 4096,
            message_bytes: usize::try_from(acloud_core::mail::MAX_MESSAGE_BYTES)
                .unwrap_or(50 * 1024 * 1024),
            messages_per_command: 100_000,
            messages_per_copy: 10_000,
            search_depth: 32,
            set_ranges: 1000,
            fetch_items: 64,
            search_criteria: 128,
            flags: 100,
            flag_bytes: 128,
            header_names: 32,
            id_parameters: 30,
            id_bytes: 1024,
            known_uid_ranges: 1000,
            subscriptions: 1000,
            unauthenticated_timeout: Duration::from_secs(60),
            authenticated_timeout: Duration::from_secs(30 * 60),
            idle_timeout: Duration::from_secs(29 * 60),
            read_timeout: Duration::from_secs(60),
            write_timeout: Duration::from_secs(60),
            revocation_interval: Duration::from_secs(3),
            revocation_safety: Duration::from_secs(60),
            auth_failures: 3,
            auth_failure_delay: Duration::from_secs(1),
            connections_per_ip: 10,
            connections_per_user: 16,
            requests_per_minute: 2000,
            literal_memory_bytes: 512 * 1024 * 1024,
        }
    }
}

pub const TOKEN_OVERHEAD: usize = 8;
pub const MAX_TAG_BYTES: usize = 128;
pub const MAX_AUTH_LINE: usize = 8 * 1024;
