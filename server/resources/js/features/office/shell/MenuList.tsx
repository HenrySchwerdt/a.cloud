import { useState } from 'react'
import Divider from '@mui/material/Divider'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import MuiMenu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import type { BoundCommand } from '../commands/types'
import { formatShortcut } from '../commands/shortcuts'
import { OfficeIcon } from '../icons/OfficeIcon'
import { useShortcutStyle } from './shortcutStyle'
import type { MenuNode } from './types'

type Props = { entries: readonly MenuNode[]; commands: ReadonlyMap<string, BoundCommand>; close: () => void }

export function MenuList({ entries, commands, close }: Props) {
  const [openSub, setOpenSub] = useState<number | null>(null)
  const t = useT()
  const style = useShortcutStyle()
  return entries.map((entry, index) => {
    if (entry.kind === 'separator') return <Divider key={`sep-${index}`} sx={{ my: 0.75 }} />
    if (entry.kind === 'submenu') {
      return (
        <SubmenuItem
          key={`sub-${entry.label}`}
          label={t(entry.label)}
          open={openSub === index}
          onEnter={() => setOpenSub(index)}
          entries={entry.entries}
          commands={commands}
          close={close}
        />
      )
    }
    const command = commands.get(entry.id)
    if (!command) return null
    return (
      <MenuItem
        key={entry.id}
        disabled={!command.enabled}
        onMouseEnter={() => setOpenSub(null)}
        onClick={() => {
          close()
          command.run()
        }}
        sx={{ minHeight: 32, py: 0, gap: 1.5, minWidth: 240 }}
      >
        <ListItemIcon sx={{ minWidth: 0 }}>
          {command.active ? <OfficeIcon name="check" size={20} /> : command.icon ? <OfficeIcon name={command.icon} size={20} /> : <OfficeIcon name="check" size={20} sx={{ visibility: 'hidden' }} />}
        </ListItemIcon>
        <ListItemText sx={{ my: 0 }} primary={t(command.label)} slotProps={{ primary: { variant: 'body1' } }} />
        {command.shortcut ? (
          <Typography variant="body2" color="text.secondary" sx={{ ml: 3, whiteSpace: 'nowrap' }}>
            {formatShortcut(command.shortcut, style)}
          </Typography>
        ) : null}
      </MenuItem>
    )
  })
}

type SubmenuProps = { label: string; open: boolean; onEnter: () => void; entries: readonly MenuNode[]; commands: ReadonlyMap<string, BoundCommand>; close: () => void }

function SubmenuItem({ label, open, onEnter, entries, commands, close }: SubmenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <MenuItem
        ref={setAnchor}
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseEnter={onEnter}
        onClick={onEnter}
        onKeyDown={(event) => (event.key === 'ArrowRight' ? onEnter() : undefined)}
        sx={{ minHeight: 32, py: 0, gap: 1.5 }}
      >
        <ListItemIcon sx={{ minWidth: 0 }}>
          <OfficeIcon name="check" size={20} sx={{ visibility: 'hidden' }} />
        </ListItemIcon>
        <ListItemText sx={{ my: 0 }} primary={label} slotProps={{ primary: { variant: 'body1' } }} />
        <OfficeIcon name="chevron_right" size={20} />
      </MenuItem>
      <MuiMenu
        open={open}
        anchorEl={anchor}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        hideBackdrop
        disableAutoFocus
        disableEnforceFocus
        slotProps={{ root: { sx: { pointerEvents: 'none' } }, paper: { sx: { pointerEvents: 'auto', ml: 0.5 } } }}
        onClose={close}
      >
        <MenuList entries={entries} commands={commands} close={close} />
      </MuiMenu>
    </>
  )
}
