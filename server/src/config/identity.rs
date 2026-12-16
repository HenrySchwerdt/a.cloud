use laravel::config::Section;

#[derive(Clone, Debug, Section)]
pub struct IdentityConfig {
    #[env("OIDC_ALLOW_PRIVATE_NETWORKS", default = false)]
    pub allow_private_networks: bool,
}
