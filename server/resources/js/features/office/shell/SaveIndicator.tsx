import Box from '@mui/material/Box'
import { useT, type MessageKey } from '@/i18n'
import { Tooltip } from '@/ui/kit'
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
      <Box
        role="status"
        aria-label={text}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, minWidth: 32, height: 32, px: look.warn ? 1 : 0, color: look.warn ? 'error.main' : 'text.primary' }}
      >
        <OfficeIcon name={look.icon} size={20} />
        {look.warn ? (
          <Box component="span" sx={{ fontSize: 12, whiteSpace: 'nowrap' }}>
            {text}
          </Box>
        ) : null}
      </Box>
    </Tooltip>
  )
}
