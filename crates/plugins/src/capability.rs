use std::collections::BTreeMap;

use acloud_core::access::{AccessDecision, TargetKind, TrustContext, ZoneSnapshot, decide};

use crate::error::{PluginError, Result};
use crate::manifest::PluginManifest;

#[derive(Clone, Debug)]
pub struct CapabilityGuard {
    plugin_id: String,
    granted_scopes: Vec<String>,
    allowed_http: Vec<String>,
    depends_on: Vec<String>,
}

impl CapabilityGuard {
    pub fn new(
        manifest: &PluginManifest,
        granted_scopes: Vec<String>,
        config_values: &BTreeMap<String, String>,
    ) -> Self {
        let allowed_http = manifest
            .capabilities
            .http
            .iter()
            .filter_map(|pattern| expand_pattern(pattern, config_values))
            .collect();
        Self {
            plugin_id: manifest.id.clone(),
            granted_scopes,
            allowed_http,
            depends_on: manifest.network.depends_on.clone(),
        }
    }

    pub fn require_scope(&self, scope: &str) -> Result<()> {
        if self.granted_scopes.iter().any(|granted| granted == scope) {
            return Ok(());
        }
        Err(PluginError::CapabilityDenied(format!(
            "plugin `{}` lacks granted scope `{scope}`",
            self.plugin_id
        )))
    }

    pub fn require_http_url(&self, raw_url: &str) -> Result<()> {
        let parsed = url::Url::parse(raw_url)
            .map_err(|_| PluginError::CapabilityDenied("invalid target URL".to_owned()))?;
        if !matches!(parsed.scheme(), "http" | "https") {
            return Err(PluginError::CapabilityDenied(
                "only http and https URLs are allowed".to_owned(),
            ));
        }
        let target_host = parsed.host_str().unwrap_or_default().to_ascii_lowercase();
        let allowed = self.allowed_http.iter().any(|pattern| {
            let trimmed = pattern.trim();
            if let Ok(allowed_url) = url::Url::parse(trimmed) {
                return allowed_url.scheme() == parsed.scheme()
                    && allowed_url
                        .host_str()
                        .is_some_and(|host| host.eq_ignore_ascii_case(&target_host))
                    && allowed_url.port_or_known_default() == parsed.port_or_known_default();
            }
            if let Some(suffix) = trimmed.strip_prefix("*.") {
                return target_host == suffix || target_host.ends_with(&format!(".{suffix}"));
            }
            target_host.eq_ignore_ascii_case(trimmed)
        });
        if allowed {
            return Ok(());
        }
        Err(PluginError::CapabilityDenied(format!(
            "plugin `{}` is not allowed to reach `{target_host}`",
            self.plugin_id
        )))
    }

    pub fn require_zone(&self, snapshot: &ZoneSnapshot, trust: &TrustContext) -> Result<()> {
        check_decision(decide(snapshot, trust, TargetKind::Plugin, &self.plugin_id))?;
        for app in &self.depends_on {
            check_decision(decide(snapshot, trust, TargetKind::App, app))?;
        }
        Ok(())
    }
}

fn check_decision(decision: AccessDecision) -> Result<()> {
    if let Some((required_zone, zone_label, _)) = decision.restriction() {
        return Err(PluginError::ZoneRestricted {
            required_zone: required_zone.to_owned(),
            zone_label: zone_label.to_owned(),
        });
    }
    Ok(())
}

fn expand_pattern(pattern: &str, config: &BTreeMap<String, String>) -> Option<String> {
    let mut result = pattern.to_owned();
    while let Some(start) = result.find("${config.") {
        let rest = &result[start + 9..];
        let end = rest.find('}')?;
        let key = &rest[..end];
        let value = config.get(key)?;
        if value.trim().is_empty() {
            return None;
        }
        result.replace_range(start..start + 9 + end + 1, value.trim());
    }
    Some(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enforces_scopes_and_http_allowlist() {
        let manifest = PluginManifest::parse_toml(
            r#"
id = "paperless-ngx"
name = "Paperless"
version = "1.0.0"
[network]
default_min_zone = "vpn"
depends_on = ["files"]
[capabilities]
http = ["${config.base_url}", "*.internal.corp"]
scopes = ["files:read", "search:index"]
"#,
        );
        assert!(manifest.is_ok());
        if let Ok(manifest) = manifest {
            let mut cfg = BTreeMap::new();
            cfg.insert(
                "base_url".to_owned(),
                "https://paperless.lan:8000".to_owned(),
            );
            let guard = CapabilityGuard::new(&manifest, vec!["files:read".to_owned()], &cfg);

            assert!(guard.require_scope("files:read").is_ok());
            assert!(matches!(
                guard.require_scope("mail:send"),
                Err(PluginError::CapabilityDenied(_))
            ));
            assert!(
                guard
                    .require_http_url("https://paperless.lan:8000/api/documents/")
                    .is_ok()
            );
            assert!(
                guard
                    .require_http_url("https://api.internal.corp/v1")
                    .is_ok()
            );
            assert!(matches!(
                guard.require_http_url("https://evil.example.com/exfil"),
                Err(PluginError::CapabilityDenied(_))
            ));
        }
    }
}
