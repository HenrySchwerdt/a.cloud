mod config;
pub mod dkim;
pub mod dsn;
mod notice;
mod route;
mod send;
mod worker;

pub use config::DeliveryConfig;
pub use send::normalize;
pub use worker::Worker;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Outcome {
    Delivered,
    Temporary(String),
    Permanent(String),
}
