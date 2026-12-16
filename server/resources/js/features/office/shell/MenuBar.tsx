import { useState } from 'react'
import Button from '@mui/material/Button'
import MuiMenu from '@mui/material/Menu'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import type { BoundCommand } from '../commands/types'
import { MenuList } from './MenuList'
import type { MenuSpec } from './types'

type Open = { id: string; anchor: HTMLElement }
type Props = { menus: readonly MenuSpec[]; commands: ReadonlyMap<string, BoundCommand> }

export function MenuBar({ menus, commands }: Props) {
  const t = useT()
  const [open, setOpen] = useState<Open | null>(null)
  const active = menus.find((menu) => menu.id === open?.id)
  const close = () => setOpen(null)
  return (
    <Box role="menubar" aria-label={t('office.menubar')} sx={{ display: 'flex', alignItems: 'center', height: 24, ml: '-7px', mt: '-3px', overflowX: 'auto', scrollbarWidth: 'none', maxWidth: '100%' }}>
      {menus.map((menu) => (
        <Button
          key={menu.id}
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={open?.id === menu.id}
          onClick={(event) => setOpen(open?.id === menu.id ? null : { id: menu.id, anchor: event.currentTarget })}
          onMouseEnter={(event) => (open ? setOpen({ id: menu.id, anchor: event.currentTarget }) : undefined)}
          sx={{
            minHeight: 24,
            minWidth: 0,
            flex: 'none',
            px: '7px',
            borderRadius: '4px',
            color: 'text.primary',
            fontWeight: 400,
            fontSize: 14,
            letterSpacing: 0,
            bgcolor: open?.id === menu.id ? 'action.selected' : undefined,
          }}
        >
          {t(menu.label)}
        </Button>
      ))}
      <MuiMenu
        open={active !== undefined}
        anchorEl={open?.anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { mt: 0.5 } } }}
      >
        {active ? <MenuList entries={active.entries} commands={commands} close={close} /> : null}
      </MuiMenu>
    </Box>
  )
}
