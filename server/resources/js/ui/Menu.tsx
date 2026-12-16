import { cloneElement, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import MuiMenu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Icon, glyph, type LucideIcon } from './Icon'
import { tokens } from './theme/tokens'
import { CheckIcon, ChevronRightIcon } from 'lucide-react'

export type MenuItemEntry = {
  kind?: 'item'
  id: string
  label: ReactNode
  text?: string
  icon?: LucideIcon | ReactElement
  shortcut?: string
  description?: string
  danger?: boolean
  disabled?: boolean
  checked?: boolean
  selected?: boolean
  submenu?: MenuEntry[]
  onHighlight?: (on: boolean) => void
  onSelect?: () => void
}

export type MenuEntry = MenuItemEntry | { kind: 'separator'; id: string } | { kind: 'heading'; id: string; label: string } | { kind: 'node'; id: string; node: ReactNode }

type EntriesProps = { entries: readonly MenuEntry[]; close: () => void }

function hasLeading(entries: readonly MenuEntry[]): boolean {
  return entries.some((entry) => (entry.kind === undefined || entry.kind === 'item') && (entry.icon !== undefined || entry.checked !== undefined))
}

function Leading({ entry, reserve }: { entry: MenuItemEntry; reserve: boolean }) {
  if (entry.icon) return <ListItemIcon>{glyph(entry.icon)}</ListItemIcon>
  if (entry.checked !== undefined) {
    return (
      <ListItemIcon>
        <Box component="span" sx={{ display: 'inline-flex', flex: 'none', visibility: entry.checked ? 'visible' : 'hidden' }}><Icon icon={CheckIcon} size={20} /></Box>
      </ListItemIcon>
    )
  }
  return reserve ? <ListItemIcon sx={{ width: 20, height: 20 }} /> : null
}

function Body({ entry }: { entry: MenuItemEntry }) {
  return (
    <>
      <ListItemText
        sx={entry.description ? { my: 0.75 } : undefined}
        primary={entry.label}
        secondary={entry.description}
        slotProps={{ primary: { variant: 'body1', component: 'div' }, secondary: { variant: 'body2', sx: { color: 'inherit', opacity: 0.75 } } }}
      />
      {entry.icon && entry.checked ? <Box component="span" sx={{ display: 'inline-flex', flex: 'none', ml: 1 }}><Icon icon={CheckIcon} size={18} /></Box> : null}
      {entry.shortcut ? (
        <Typography variant="body2" color="inherit" sx={{ ml: 3, opacity: 0.7 }}>
          {entry.shortcut}
        </Typography>
      ) : null}
    </>
  )
}

type RowProps = {
  entry: MenuItemEntry
  close: () => void
  reserve: boolean
  sub: HTMLElement | null
  keyboard: boolean
  openSub: (anchor: HTMLElement, keyboard: boolean) => void
  closeSub: () => void
}

function Row({ entry, close, reserve, sub, keyboard, openSub, closeSub }: RowProps) {
  const highlight = (on: boolean) => entry.onHighlight?.(on)
  const danger = entry.danger ? { color: 'error.main', '& .MuiListItemIcon-root': { color: 'error.main' } } : undefined
  const activate = () => {
    highlight(false)
    close()
    entry.onSelect?.()
  }
  return (
    <>
      <MenuItem
        disabled={entry.disabled}
        selected={sub !== null || (entry.selected ?? entry.checked)}
        role={entry.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
        aria-checked={entry.checked}
        aria-haspopup={entry.submenu ? 'menu' : undefined}
        aria-expanded={entry.submenu ? sub !== null : undefined}
        onMouseEnter={(event) => {
          highlight(true)
          if (entry.submenu && !entry.disabled) openSub(event.currentTarget, false)
          else closeSub()
        }}
        onMouseLeave={() => highlight(false)}
        onFocus={() => {
          highlight(true)
          if (!sub) closeSub()
        }}
        onBlur={() => highlight(false)}
        onClick={(event) => {
          if (entry.submenu && !entry.onSelect) openSub(event.currentTarget, false)
          else activate()
        }}
        onKeyDown={(event) => {
          if (entry.submenu && event.key === 'ArrowRight') {
            event.preventDefault()
            event.stopPropagation()
            openSub(event.currentTarget, true)
          }
        }}
        sx={danger}
      >
        <Leading entry={entry} reserve={reserve} />
        <Body entry={entry} />
        {entry.submenu ? (
          <Box
            component="span"
            onClick={(event) => {
              event.stopPropagation()
              const anchor = event.currentTarget.parentElement
              if (anchor) openSub(anchor, false)
            }}
            sx={{ display: 'inline-flex', ml: 1, color: 'text.secondary' }}
          >
            <Icon icon={ChevronRightIcon} size={20} />
          </Box>
        ) : null}
      </MenuItem>
      {entry.submenu ? (
        <MuiMenu
          anchorEl={sub}
          open={sub !== null}
          onClose={() => {
            if (keyboard) sub?.focus()
            closeSub()
          }}
          anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'left' }}
          slotProps={{ root: { sx: { pointerEvents: 'none' } }, paper: { sx: { pointerEvents: 'auto' } } }}
          hideBackdrop
          disableAutoFocus={!keyboard}
          disableEnforceFocus
          disableRestoreFocus
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') {
              event.preventDefault()
              event.stopPropagation()
              sub?.focus()
              closeSub()
            }
          }}
        >
          <Entries entries={entry.submenu} close={() => { closeSub(); close() }} />
        </MuiMenu>
      ) : null}
    </>
  )
}

function Entries({ entries, close }: EntriesProps) {
  const reserve = hasLeading(entries)
  const [active, setActive] = useState<{ id: string; anchor: HTMLElement; keyboard: boolean } | null>(null)
  return entries.map((entry) => {
    switch (entry.kind) {
      case 'separator':
        return <Divider key={entry.id} sx={{ my: 0.5 }} />
      case 'heading':
        return (
          <ListSubheader key={entry.id} sx={{ background: 'transparent', lineHeight: '28px', fontSize: 12, color: 'text.secondary' }}>
            {entry.label}
          </ListSubheader>
        )
      case 'node':
        return (
          <Box key={entry.id} sx={{ px: `${tokens.space.itemInset}px`, py: 0.5 }}>
            {entry.node}
          </Box>
        )
      case 'item':
      case undefined:
        return (
          <Row
            key={entry.id}
            entry={entry}
            close={close}
            reserve={reserve}
            sub={active?.id === entry.id ? active.anchor : null}
            keyboard={active?.id === entry.id && active.keyboard}
            openSub={(anchor, keyboard) => setActive({ id: entry.id, anchor, keyboard })}
            closeSub={() => setActive(null)}
          />
        )
    }
  })
}

type MenuProps = {
  trigger: ReactElement<{ onClick?: (event: MouseEvent<HTMLElement>) => void }>
  entries: readonly MenuEntry[]
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  open?: boolean
  onOpenChange?: (open: boolean) => void
  restoreFocus?: boolean
}

export function Menu({ trigger, entries, align = 'start', side = 'bottom', open, onOpenChange, restoreFocus = true }: MenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [element, setElement] = useState<HTMLElement | null>(null)
  const controlled = open !== undefined
  const isOpen = controlled ? open && element !== null : anchor !== null
  const target = controlled ? element : anchor
  const close = () => {
    setAnchor(null)
    onOpenChange?.(false)
  }
  const horizontal = align === 'end' ? 'right' : 'left'
  return (
    <>
      <Box component="span" ref={setElement} sx={{ display: 'inline-flex' }}>
        {cloneElement(trigger, {
          onClick: (event: MouseEvent<HTMLElement>) => {
            trigger.props.onClick?.(event)
            setAnchor(element)
            onOpenChange?.(true)
          },
        })}
      </Box>
      <MuiMenu
        anchorEl={target}
        open={isOpen}
        onClose={close}
        disableRestoreFocus={!restoreFocus}
        anchorOrigin={{ vertical: side === 'top' ? 'top' : 'bottom', horizontal }}
        transformOrigin={{ vertical: side === 'top' ? 'bottom' : 'top', horizontal }}
        slotProps={{ paper: { sx: { mt: side === 'top' ? -0.5 : 0.5 } } }}
      >
        <Entries entries={entries} close={close} />
      </MuiMenu>
    </>
  )
}

type ContextProps = {
  children: ReactElement<{ onContextMenu?: (event: MouseEvent<HTMLElement>) => void }>
  entries: readonly MenuEntry[]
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
      <MuiMenu open={point !== null} onClose={close} anchorReference="anchorPosition" anchorPosition={point ? { top: point.y, left: point.x } : undefined} transitionDuration={tokens.motion.close}>
        <Entries entries={entries} close={close} />
      </MuiMenu>
    </>
  )
}
