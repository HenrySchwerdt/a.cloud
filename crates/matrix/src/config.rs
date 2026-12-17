#[derive(Clone, Debug)]
pub struct MatrixConfig {
    pub public_url: String,
    pub rtc_focus_url: Option<String>,
    pub push_allow_local: bool,
}

impl MatrixConfig {
    pub fn base_url(&self) -> &str {
        self.public_url.trim_end_matches('/')
    }
}
