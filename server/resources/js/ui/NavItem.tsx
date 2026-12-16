import { router } from '@inertiajs/react'
import type { DragEvent } from 'react'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import { Icon, type IconName } from './Icon'

type DropBind = {
  onDragEnter: (event: DragEvent) => void
  onDragOver: (event: DragEvent) => void
  onDragLeave: (event: DragEvent) => void
  onDrop: (event: DragEvent) => void
}

type Props = {
  href: string
  icon: IconName
  label: string
  active: boolean
  filledWhenActive?: boolean
  drop?: { isOver: boolean; bind: DropBind }
  prefetch?: boolean
}

export function NavItem({ href, icon, label, active, filledWhenActive = false, drop, prefetch = true }: Props) {
  return (
    <ListItemButton
      href={href}
      onPointerEnter={() => (prefetch ? router.prefetch(href, { method: 'get' }, { cacheFor: '30s' }) : undefined)}
      selected={active}
      aria-current={active ? 'page' : undefined}
      sx={{
        gap: 1.5,
        '&.Mui-selected, &.Mui-selected:hover': {
          bgcolor: 'primaryContainer.main',
          color: 'primaryContainer.contrastText',
          '& .MuiListItemIcon-root': { color: 'inherit' },
        },
        ...(drop?.isOver && { outline: '2px solid var(--mui-palette-primary-main)' }),
      }}
      {...drop?.bind}
    >
      <ListItemIcon sx={{ color: 'inherit' }}>
        <Icon name={icon} filled={active && filledWhenActive} size={20} />
      </ListItemIcon>
      <ListItemText sx={{ my: 0 }} primary={label} slotProps={{ primary: { variant: 'subtitle2', color: 'inherit', sx: { fontWeight: active ? 500 : 400 } } }} />
    </ListItemButton>
  )
}
