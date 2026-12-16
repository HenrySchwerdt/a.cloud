import { useState, type FocusEvent, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { Menu } from '@/ui/Menu'
import { ToolbarButton } from '@/ui/kit'
import type { BoundCommand } from '../commands/types'
import { menuEntries, type CustomRenderers } from './menuEntries'
import { nextStop, rovingOwner, ROVING_ATTRIBUTE } from './roving'
import { useShortcutStyle } from './shortcutStyle'
import type { MenuSpec } from './types'

type Props = { menus: readonly MenuSpec[]; commands: ReadonlyMap<string, BoundCommand>; custom?: CustomRenderers }

export function MenuBar({ menus, commands, custom = {} }: Props) {
  const t = useT()
  const style = useShortcutStyle()
  const [open, setOpen] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const current = focused ?? menus[0]?.id ?? null
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    const owner = rovingOwner(event.target)
    if (owner) setFocused(owner.getAttribute(ROVING_ATTRIBUTE))
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const target = nextStop(event.currentTarget, rovingOwner(event.target), event.key)
    if (!target) return
    event.preventDefault()
    target.focus()
  }
  return (
    <Box onFocus={onFocus} onKeyDown={onKeyDown} role="menubar" aria-label={t('office.menubar')} sx={{ display: 'flex', alignItems: 'center', height: 28, ml: '-7px', mt: '-6px', overflowX: 'auto', scrollbarWidth: 'none', maxWidth: '100%' }}>
      {menus.map((menu) => (
        <Menu
          key={menu.id}
          open={open === menu.id}
          onOpenChange={(next) => setOpen(next ? menu.id : open === menu.id ? null : open)}
          restoreFocus={false}
          trigger={
            <ToolbarButton
              role="menuitem"
              data-roving={menu.id}
              tabIndex={current === menu.id ? 0 : -1}
              aria-expanded={open === menu.id}
              label={t(menu.label)}
              text={t(menu.label)}
              onMouseEnter={() => (open !== null ? setOpen(menu.id) : undefined)}
            />
          }
          entries={menuEntries(menu.entries, { t, commands, style, custom, close: () => setOpen(null) }, menu.id)}
        />
      ))}
    </Box>
  )
}
