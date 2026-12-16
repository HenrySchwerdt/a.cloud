use laravel::config::Section;

#[derive(Clone, Debug, Section)]
pub struct MatrixSettings {
    #[env("LIVEKIT_URL")]
    pub livekit_url: Option<String>,
}
