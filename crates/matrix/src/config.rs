use std::future::Future;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::Arc;

pub type ThumbnailFuture = Pin<Box<dyn Future<Output = Option<Vec<u8>>> + Send>>;
pub type Thumbnailer = Arc<dyn Fn(PathBuf, String, u32, String) -> ThumbnailFuture + Send + Sync>;

#[derive(Clone)]
pub struct MatrixConfig {
    pub public_url: String,
    pub rtc_focus_url: Option<String>,
    pub push_allow_local: bool,
    pub thumbnailer: Option<Thumbnailer>,
}

impl MatrixConfig {
    pub fn base_url(&self) -> &str {
        self.public_url.trim_end_matches('/')
    }
}
