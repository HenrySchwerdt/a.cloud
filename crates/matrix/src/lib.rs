mod config;
mod discovery;
mod error;
mod extract;
mod ids;
mod limits;
mod routes;
mod state;

pub use config::MatrixConfig;
pub use error::{ApiError, ApiResult};
pub use extract::ClientAddress;
pub use routes::router;
pub use state::Matrix;
