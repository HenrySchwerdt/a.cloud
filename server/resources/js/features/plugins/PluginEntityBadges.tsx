import { ExternalLinkIcon, LockIcon } from 'lucide-react'
import type { PluginEntityLinkView, PluginEntityLinksResponse } from '@/types/api'
import { call } from '@/http/client'
import { withQuery } from '@/http/url'
import { useT } from '@/i18n'
import { Frame } from '@/ui/Box'
import { Icon } from '@/ui/Icon'
import { StatusChip } from '@/ui/kit'
import { useAsyncResult } from '@/ui/hooks/useAsyncResult'

function toneOf(raw: string): 'success' | 'error' | 'warning' | 'neutral' {
  if (raw === 'success' || raw === 'error' || raw === 'warning') return raw
  return 'neutral'
}

type Props = {
  targetKind: string
  targetId: string
}

export function PluginEntityBadges({ targetKind, targetId }: Props) {
  const t = useT()
  const response = useAsyncResult<PluginEntityLinksResponse | null>(
    `links:${targetKind}:${targetId}`,
    () => call<PluginEntityLinksResponse>('get', withQuery('/plugins/links', { targetKind, targetIds: targetId })),
    null,
    0,
  )
  const links = response?.links ?? []
  if (links.length === 0) return null
  return (
    <Frame tone="muted" className="flex flex-col gap-2 p-3">
      <span className="text-xs font-semibold text-foreground">{t('shell.plugins.links')}</span>
      <div className="flex flex-col gap-1.5">
        {links.map((link) => (
          <LinkRow key={link.id} link={link} />
        ))}
      </div>
    </Frame>
  )
}

function LinkRow({ link }: { link: PluginEntityLinkView }) {
  const t = useT()
  if (link.access.state === 'zoneRestricted') {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon icon={LockIcon} size={13} />
        <span>{t('zone.onlyVia', { zone: link.access.zoneLabel })}</span>
      </div>
    )
  }
  const label = link.title || `${link.externalKind} #${link.externalId}`
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <div className="flex min-w-0 items-center gap-1.5">
        <StatusChip tone={toneOf(link.tone)} label={link.status || link.externalKind} />
        <span className="truncate text-foreground">{label}</span>
      </div>
      {link.url ? (
        <a href={link.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center text-muted-foreground hover:text-foreground">
          <Icon icon={ExternalLinkIcon} size={13} />
        </a>
      ) : null}
    </div>
  )
}
