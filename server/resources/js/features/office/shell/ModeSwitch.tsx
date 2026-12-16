import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { useT, type MessageKey } from '@/i18n'
import { OfficeIcon, type OfficeIconName } from '../icons/OfficeIcon'
import type { ModeId } from './types'

type ModeEntry = { id: ModeId; icon: OfficeIconName; label: MessageKey; hint: MessageKey }

const MODES: readonly ModeEntry[] = [
  { id: 'edit', icon: 'edit', label: 'office.mode.edit', hint: 'office.mode.editHint' },
  { id: 'view', icon: 'visibility', label: 'office.mode.view', hint: 'office.mode.viewHint' },
]

type Props = { mode: ModeId; onChange: (mode: ModeId) => void }

export function ModeSwitch({ mode, onChange }: Props) {
  const t = useT()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const current = MODES.find((entry) => entry.id === mode) ?? MODES[0]
  if (!current) return null
  return (
    <>
      <Button
        data-roving="mode"
        aria-label={t('office.mode')}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ minHeight: 32, px: 1.5, borderRadius: '6px', color: 'text.primary', fontWeight: 400, fontSize: 14, letterSpacing: 0, gap: 1.25, flex: 'none' }}
      >
        <OfficeIcon name={current.icon} size={20} />
        {t(current.label)}
        <OfficeIcon name="arrow_drop_down" size={20} sx={{ ml: 0.5, color: 'text.secondary' }} />
      </Button>
      <Menu open={anchor !== null} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { sx: { mt: 0.5 } } }}>
        {MODES.map((entry) => (
          <MenuItem
            key={entry.id}
            selected={entry.id === mode}
            onClick={() => {
              setAnchor(null)
              onChange(entry.id)
            }}
            sx={{ minWidth: 280, py: 1 }}
          >
            <ListItemIcon>
              <OfficeIcon name={entry.icon} size={20} />
            </ListItemIcon>
            <ListItemText primary={t(entry.label)} secondary={t(entry.hint)} />
            {entry.id === mode ? <Box component="span" sx={{ display: 'flex', ml: 2 }}><OfficeIcon name="check" size={20} /></Box> : null}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
