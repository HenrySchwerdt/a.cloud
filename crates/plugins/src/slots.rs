use acloud_api::{PluginSlotView, ResourceAccess};
use acloud_core::access::{AccessDecision, TargetKind, TrustContext, ZoneSnapshot, decide};
use acloud_core::plugins::InstalledPlugin;

use crate::error::Result;
use crate::manager::PluginManager;
use crate::manifest::PluginManifest;

impl PluginManager {
    pub async fn active_manifests(&self) -> Result<Vec<(InstalledPlugin, PluginManifest)>> {
        let records = self.cloud_ref().plugins.list_plugins().await?;
        let mut out = Vec::new();
        for record in records {
            if !record.enabled {
                continue;
            }
            if let Ok(manifest) =
                serde_json::from_value::<PluginManifest>(record.manifest_json.clone())
            {
                out.push((record, manifest));
            }
        }
        Ok(out)
    }

    pub async fn slots_for_target(
        &self,
        target: &str,
        snapshot: &ZoneSnapshot,
        trust: &TrustContext,
    ) -> Result<Vec<PluginSlotView>> {
        let manifests = self.active_manifests().await?;
        let mut out = Vec::new();
        for (_, manifest) in manifests {
            let decision = decide(snapshot, trust, TargetKind::Plugin, &manifest.id);
            let access = match decision {
                AccessDecision::Allowed => ResourceAccess::Available,
                AccessDecision::Hidden { .. } => continue,
                AccessDecision::Locked {
                    required_zone,
                    zone_label,
                    ..
                } => ResourceAccess::ZoneRestricted {
                    required_zone,
                    zone_label,
                },
            };
            for slot in manifest.slot_views(&access) {
                if target.is_empty() || slot.target == target {
                    out.push(slot);
                }
            }
        }
        Ok(out)
    }
}
