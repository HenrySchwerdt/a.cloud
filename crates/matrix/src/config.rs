#[derive(Clone, Debug)]
pub struct MatrixConfig {
    pub public_url: String,
    pub livekit_url: Option<String>,
}

impl MatrixConfig {
    pub fn base_url(&self) -> &str {
        self.public_url.trim_end_matches('/')
    }
}
