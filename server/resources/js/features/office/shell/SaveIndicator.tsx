import { useT, type MessageKey } from '@/i18n'
import { Tooltip } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { OfficeIcon, type OfficeIconName } from '../icons/OfficeIcon'
import type { BlockedReason, SaveStatus } from '../port/types'

const BLOCKED_LABELS: Record<BlockedReason, MessageKey> = { locked: 'office.save.locked', viewer: 'office.save.viewer', too_large: 'office.save.tooLarge', rejected: 'office.save.rejected' }

type Look = { icon: OfficeIconName; label: MessageKey; warn: boolean }

function lookOf(status: SaveStatus): Look {
  switch (status.kind) {
    case 'saved':
      return { icon: 'cloud_done', label: 'office.save.saved', warn: false }
    case 'dirty':
    case 'saving':
      return { icon: 'sync', label: 'office.save.saving', warn: false }
    case 'retrying':
      return { icon: 'cloud_off', label: 'office.save.retrying', warn: true }
    case 'conflict':
      return { icon: 'cloud_off', label: 'office.save.conflict', warn: true }
    case 'blocked':
      return { icon: 'cloud_off', label: BLOCKED_LABELS[status.reason], warn: true }
  }
}

export function SaveIndicator({ status }: { status: SaveStatus }) {
  const t = useT()
  const look = lookOf(status)
  const text = t(look.label)
  return (
    <Tooltip label={text}>
      <div role="status" aria-label={text} className={cn('flex h-dense min-w-dense items-center justify-center gap-1.5', look.warn ? 'px-2 text-destructive' : 'text-subtle')}>
        <OfficeIcon name={look.icon} size={16} />
        <span className={cn("text-xs whitespace-nowrap", !look.warn && "hidden sm:inline")}>{text}</span>
      </div>
    </Tooltip>
  )
}
