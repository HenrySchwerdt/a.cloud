use laravel::config::Section;

#[derive(Clone, Debug, Section)]
pub struct MatrixSettings {
    #[env("MATRIX_RTC_FOCUS_URL")]
    pub livekit_url: Option<String>,
}
