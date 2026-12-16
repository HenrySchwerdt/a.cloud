import { router } from '@inertiajs/react'
import type { DragEvent } from 'react'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import { Icon, type IconName } from './Icon'
import { tokens } from './theme/tokens'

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
      sx={drop?.isOver ? { outline: '2px solid var(--mui-palette-primary-main)' } : undefined}
      {...drop?.bind}
    >
      <ListItemIcon sx={{ color: active ? 'text.primary' : 'text.secondary' }}>
        <Icon name={icon} filled={active && filledWhenActive} size={tokens.icon.small} />
      </ListItemIcon>
      <ListItemText sx={{ my: 0 }} primary={label} slotProps={{ primary: { variant: 'subtitle2', color: 'inherit', noWrap: true, sx: { fontWeight: active ? 500 : 400 } } }} />
    </ListItemButton>
  )
}
