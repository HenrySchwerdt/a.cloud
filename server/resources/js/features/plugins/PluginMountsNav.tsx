import { FolderSyncIcon, LockIcon } from 'lucide-react'
import type { PluginMountsResponse } from '@/types/api'
import { call } from '@/http/client'
import { useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { NavItem } from '@/ui/NavItem'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'

export function PluginMountsNav({ activePath }: { activePath: string }) {
  const t = useT()
  const response = useAsyncResult<PluginMountsResponse | null>(
    'files:mounts',
    () => call<PluginMountsResponse>('get', '/files/mounts'),
    null,
    0,
  )
  const mounts = response?.mounts ?? []
  if (mounts.length === 0) return null
  return (
    <section aria-label={t('shell.plugins.mounts')} className="mt-3 flex flex-col gap-0.5 border-t border-border pt-3">
      <span className="px-3 pb-1 text-xs font-medium text-muted-foreground">{t('shell.plugins.mounts')}</span>
      {mounts.map((mount) => {
        const href = `/apps/${mount.pluginId}/mounts/${mount.mountKey}`
        if (mount.access.state === 'zoneRestricted') {
          return (
            <div key={mount.id} className="flex items-center gap-2.5 px-3 py-1.5 text-xs text-muted-foreground">
              <Icon icon={LockIcon} size={14} className="shrink-0" />
              <span className="truncate">{mount.displayName}</span>
            </div>
          )
        }
        return (
          <NavItem
            key={mount.id}
            href={href}
            icon={FolderSyncIcon}
            label={mount.displayName}
            active={activePath.startsWith(href)}
          />
        )
      })}
    </section>
  )
}
