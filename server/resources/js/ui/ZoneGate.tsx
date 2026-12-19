import type { ReactNode } from 'react'
import { LockIcon } from 'lucide-react'
import type { ResourceAccess } from '@/types/api'
import { Frame } from '@/ui/Box'
import { Icon } from '@/ui/Icon'
import { Tag } from '@/ui/kit'
import { useAccess } from '@/ui/useAccess'

type Props = {
  target: string
  kind?: 'app' | 'plugin'
  access?: ResourceAccess
  title?: string
  masked?: boolean
  compact?: boolean
  protectedLabel?: string
  zoneHint?: (zone: string) => string
  children: ReactNode
}

const defaultHint = (zone: string) => `Available only via ${zone}`

export function ZoneGate({
  target,
  kind = 'app',
  access,
  title,
  masked = false,
  compact = false,
  protectedLabel = 'Protected item',
  zoneHint = defaultHint,
  children,
}: Props) {
  const resolved = useAccess(target, kind)
  const restricted =
    access?.state === 'zoneRestricted'
      ? { requiredZone: access.requiredZone, zoneLabel: access.zoneLabel }
      : !resolved.allowed
        ? { requiredZone: resolved.requiredZone ?? 'vpn', zoneLabel: resolved.zoneLabel ?? resolved.requiredZone ?? 'VPN' }
        : null

  if (!restricted) return <>{children}</>
  if (!access && resolved.hidden) return null

  const label = masked || !title ? protectedLabel : title
  const hint = zoneHint(restricted.zoneLabel)

  if (compact) {
    return (
      <Frame className="w-fit max-w-full border-dashed bg-muted/40">
        <div
          role="note"
          aria-label={`${label} — ${hint}`}
          data-zone-restricted={restricted.requiredZone}
          className="flex h-row items-center gap-2 px-3 text-sm text-muted-foreground"
        >
          <Icon icon={LockIcon} size={15} className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate font-medium text-foreground">{label}</span>
          <Tag>{hint}</Tag>
        </div>
      </Frame>
    )
  }

  return (
    <Frame className="border-dashed bg-muted/40 p-4">
      <div
        role="note"
        aria-label={`${label} — ${hint}`}
        data-zone-restricted={restricted.requiredZone}
        className="flex items-start gap-3"
      >
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <Icon icon={LockIcon} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        </div>
      </div>
    </Frame>
  )
}
