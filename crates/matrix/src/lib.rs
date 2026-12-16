mod audit;
mod config;
mod devices;
mod discovery;
mod error;
mod extract;
mod ids;
mod limits;
mod login;
mod profile;
mod routes;
mod state;
mod uia;

pub use config::MatrixConfig;
pub use error::{ApiError, ApiResult};
pub use extract::ClientAddress;
pub use routes::router;
pub use state::Matrix;
