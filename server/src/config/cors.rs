use laravel::config;
use laravel::config::cors::{Allowed, Cors};

#[config::section]
fn cors() -> Cors {
    Cors {
        paths: vec!["livekit/*".to_owned()],
        methods: Allowed::Any,
        origins: Allowed::Any,
        origin_patterns: Vec::new(),
        headers: Allowed::Any,
        exposed_headers: Vec::new(),
        max_age: None,
        credentials: false,
    }
}
