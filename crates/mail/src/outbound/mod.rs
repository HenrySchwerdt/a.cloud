mod config;
pub mod dkim;
pub mod dsn;
mod notice;
pub mod policy;
mod route;
mod send;
pub mod sts;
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
