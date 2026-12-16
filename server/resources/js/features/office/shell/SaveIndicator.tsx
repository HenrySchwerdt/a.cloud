import Box from '@mui/material/Box'
import Tooltip from '@mui/material/Tooltip'
import { useT, type MessageKey } from '@/i18n'
import { OfficeIcon, type OfficeIconName } from '../icons/OfficeIcon'
import type { SaveStatus } from '../port/types'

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
      return { icon: 'cloud_off', label: status.reason === 'locked' ? 'office.save.locked' : 'office.save.viewer', warn: true }
  }
}

export function SaveIndicator({ status }: { status: SaveStatus }) {
  const t = useT()
  const look = lookOf(status)
  const text = t(look.label)
  return (
    <Tooltip title={text}>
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
