import type { PluginCatalogItemView } from '@/types/api'
import { Card } from '@/ui/Card'
import { Page } from '@/ui/Page'
import { StatusChip } from '@/ui/kit'
import { ZoneGate } from '@/ui/ZoneGate'

export function PluginAppPage({ plugin, path }: { plugin: PluginCatalogItemView; path: string }) {
  return (
    <Page title={plugin.name} lead={plugin.description || undefined}>
      <ZoneGate target={plugin.id} kind="plugin" title={plugin.name}>
        <Card title={plugin.name} description={path || undefined}>
          <div className="flex flex-wrap gap-2">
            <StatusChip tone="success" label={`v${plugin.version}`} />
            <StatusChip tone="neutral" label={plugin.runtime} />
          </div>
        </Card>
      </ZoneGate>
    </Page>
  )
}

export function PluginPublicPage({ plugin, path }: { plugin: PluginCatalogItemView; path: string; data: unknown }) {
  return (
    <Page title={plugin.name} lead={plugin.description || undefined}>
      <ZoneGate target={plugin.id} kind="plugin" title={plugin.name}>
        <Card title={plugin.name} description={path || undefined}>
          <StatusChip tone="success" label={`v${plugin.version}`} />
        </Card>
      </ZoneGate>
    </Page>
  )
}
