import type { ReactNode } from 'react'
import Popover from '@mui/material/Popover'
import { tokens } from '../theme/tokens'

export type Placement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end' | 'right-start' | 'left-start'

type Props = {
  open: boolean
  anchor?: HTMLElement | null
  position?: { x: number; y: number }
  width?: number
  onClose: () => void
  placement?: Placement
  children: ReactNode
  padding?: number
  label?: string
  restoreFocus?: boolean
  rounded?: boolean
}

function origins(placement: Placement) {
  switch (placement) {
    case 'bottom-end':
      return { anchor: { vertical: 'bottom', horizontal: 'right' }, transform: { vertical: 'top', horizontal: 'right' } } as const
    case 'top-start':
      return { anchor: { vertical: 'top', horizontal: 'left' }, transform: { vertical: 'bottom', horizontal: 'left' } } as const
    case 'top-end':
      return { anchor: { vertical: 'top', horizontal: 'right' }, transform: { vertical: 'bottom', horizontal: 'right' } } as const
    case 'right-start':
      return { anchor: { vertical: 'top', horizontal: 'right' }, transform: { vertical: 'top', horizontal: 'left' } } as const
    case 'left-start':
      return { anchor: { vertical: 'top', horizontal: 'left' }, transform: { vertical: 'top', horizontal: 'right' } } as const
    case 'bottom-start':
      return { anchor: { vertical: 'bottom', horizontal: 'left' }, transform: { vertical: 'top', horizontal: 'left' } } as const
  }
}

export function Surface({ open, anchor, position, width, onClose, placement = 'bottom-start', children, padding = tokens.space.gap, label, restoreFocus = true, rounded = false }: Props) {
  const place = origins(placement)
  const vertical = placement.startsWith('bottom') ? tokens.space.surfacePadding : placement.startsWith('top') ? -tokens.space.surfacePadding : 0
  return (
    <Popover
      open={open && (anchor != null || position != null)}
      anchorReference={position ? 'anchorPosition' : 'anchorEl'}
      anchorPosition={position ? { top: position.y, left: position.x } : undefined}
      anchorEl={anchor}
      onClose={onClose}
      anchorOrigin={place.anchor}
      transformOrigin={place.transform}
      disableRestoreFocus={!restoreFocus}
      slotProps={{ paper: { role: 'dialog', 'aria-label': label, sx: { mt: `${vertical}px`, p: `${padding}px`, width: width ?? 'max-content', maxWidth: 'calc(100vw - 16px)', ...(rounded && { borderRadius: '24px', bgcolor: 'surfaceContainerLow' }) } } }}
    >
      {children}
    </Popover>
  )
}
