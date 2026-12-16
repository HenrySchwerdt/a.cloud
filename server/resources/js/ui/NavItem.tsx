import { router } from '@inertiajs/react'
import type { DragEvent } from 'react'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import { Icon, type LucideIcon } from './Icon'

type DropBind = {
  onDragEnter: (event: DragEvent) => void
  onDragOver: (event: DragEvent) => void
  onDragLeave: (event: DragEvent) => void
  onDrop: (event: DragEvent) => void
}

type Props = {
  href: string
  icon: LucideIcon
  label: string
  active: boolean
  drop?: { isOver: boolean; bind: DropBind }
  prefetch?: boolean
}

export function NavItem({ href, icon, label, active, drop, prefetch = true }: Props) {
  return (
    <ListItemButton
      href={href}
      onPointerEnter={() => (prefetch ? router.prefetch(href, { method: 'get' }, { cacheFor: '30s' }) : undefined)}
      selected={active}
      aria-current={active ? 'page' : undefined}
      sx={drop?.isOver ? { outline: '2px solid var(--mui-palette-primary-main)' } : undefined}
      {...drop?.bind}
    >
      <ListItemIcon sx={{ color: active ? 'primary.main' : 'text.secondary' }}>
        <Icon icon={icon} size={20} />
      </ListItemIcon>
      <ListItemText sx={{ my: 0 }} primary={label} slotProps={{ primary: { variant: 'subtitle2', color: 'inherit', sx: { fontWeight: active ? 500 : 400 } } }} />
    </ListItemButton>
  )
}
