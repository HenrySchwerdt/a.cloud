import { cloneElement, useState, type MouseEvent, type ReactElement } from 'react'
import Divider from '@mui/material/Divider'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import MuiMenu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ListSubheader from '@mui/material/ListSubheader'
import Typography from '@mui/material/Typography'
import { Icon, type IconName } from './Icon'

export type MenuEntry =
  | {
      kind?: 'item'
      id: string
      label: string
      icon?: IconName
      shortcut?: string
      danger?: boolean
      disabled?: boolean
      checked?: boolean
      onSelect: () => void
    }
  | { kind: 'separator'; id: string }
  | { kind: 'heading'; id: string; label: string }

function Entries({ entries, close }: { entries: MenuEntry[]; close: () => void }) {
  return entries.map((entry) => {
    switch (entry.kind) {
      case 'separator':
        return <Divider key={entry.id} sx={{ my: 1 }} />
      case 'heading':
        return (
          <ListSubheader key={entry.id} sx={{ background: 'transparent', lineHeight: '32px' }}>
            {entry.label}
          </ListSubheader>
        )
      case 'item':
      case undefined:
        return (
          <MenuItem
            key={entry.id}
            disabled={entry.disabled}
            onClick={() => {
              close()
              entry.onSelect()
            }}
            sx={entry.danger ? { color: 'error.main', '& .MuiListItemIcon-root': { color: 'error.main' } } : undefined}
          >
            {entry.checked !== undefined ? (
              <ListItemIcon>{entry.checked ? <Icon name="check" size={20} /> : <Icon name="check" size={20} sx={{ visibility: 'hidden' }} />}</ListItemIcon>
            ) : entry.icon ? (
              <ListItemIcon>
                <Icon name={entry.icon} size={20} />
              </ListItemIcon>
            ) : null}
            <ListItemText primary={entry.label} slotProps={{ primary: { variant: 'body1' } }} />
            {entry.shortcut ? (
              <Typography variant="body2" color="text.secondary" sx={{ ml: 3 }}>
                {entry.shortcut}
              </Typography>
            ) : null}
          </MenuItem>
        )
    }
  })
}

type MenuProps = {
  trigger: ReactElement<{ onClick?: (event: MouseEvent<HTMLElement>) => void }>
  entries: MenuEntry[]
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function Menu({ trigger, entries, align = 'start', side = 'bottom', onOpenChange }: MenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const close = () => {
    setAnchor(null)
    onOpenChange?.(false)
  }
  const horizontal = align === 'end' ? 'right' : 'left'
  return (
    <>
      {cloneElement(trigger, {
        onClick: (event: MouseEvent<HTMLElement>) => {
          trigger.props.onClick?.(event)
          setAnchor(event.currentTarget)
          onOpenChange?.(true)
        },
      })}
      <MuiMenu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={close}
        anchorOrigin={{ vertical: side === 'top' ? 'top' : 'bottom', horizontal }}
        transformOrigin={{ vertical: side === 'top' ? 'bottom' : 'top', horizontal }}
        slotProps={{ paper: { sx: { mt: 0.5 } } }}
      >
        <Entries entries={entries} close={close} />
      </MuiMenu>
    </>
  )
}

type ContextProps = {
  children: ReactElement<{ onContextMenu?: (event: MouseEvent<HTMLElement>) => void }>
  entries: MenuEntry[]
  onOpen?: () => void
  disabled?: boolean
}

export function ContextMenu({ children, entries, onOpen, disabled }: ContextProps) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const child = children
  const close = () => setPoint(null)
  return (
    <>
      {cloneElement(child, {
        onContextMenu: (event: MouseEvent<HTMLElement>) => {
          child.props.onContextMenu?.(event)
          if (disabled) return
          event.preventDefault()
          onOpen?.()
          setPoint({ x: event.clientX + 2, y: event.clientY - 6 })
        },
      })}
      <MuiMenu open={point !== null} onClose={close} anchorReference="anchorPosition" anchorPosition={point ? { top: point.y, left: point.x } : undefined} transitionDuration={120}>
        <Entries entries={entries} close={close} />
      </MuiMenu>
    </>
  )
}
