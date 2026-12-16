import type { ReactNode } from 'react'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import { tokens } from '../theme/tokens'

export type Rect = { left: number; top: number; width: number; height: number }

type Props = { open: boolean; rect: Rect | null; placement?: 'top' | 'bottom'; children: ReactNode; label?: string }

export function FloatingBar({ open, rect, placement = 'top', children, label }: Props) {
  const anchor = rect
    ? {
        getBoundingClientRect: () => ({ ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height, toJSON: () => rect }),
      }
    : null
  return (
    <Popper open={open && anchor !== null} anchorEl={anchor} placement={placement} modifiers={[{ name: 'flip', enabled: true }, { name: 'preventOverflow', options: { padding: 8 } }, { name: 'offset', options: { offset: [0, 8] } }]} sx={{ zIndex: 'modal' }}>
      <Paper role="toolbar" aria-label={label} elevation={tokens.elevation.surface} sx={{ p: 0.5, borderRadius: `${tokens.radius.surface}px`, display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {children}
      </Paper>
    </Popper>
  )
}
