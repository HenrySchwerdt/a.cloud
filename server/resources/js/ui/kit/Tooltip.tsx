import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import MuiTooltip from '@mui/material/Tooltip'

type Props = { label: ReactNode; shortcut?: string; children: ReactElement; placement?: 'top' | 'bottom' | 'left' | 'right' }

export function Tooltip({ label, shortcut, children, placement = 'bottom' }: Props) {
  const title = shortcut ? (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      {label}
      <Box component="span" sx={{ opacity: 0.7 }}>
        {shortcut}
      </Box>
    </Box>
  ) : (
    label
  )
  return (
    <MuiTooltip title={title} placement={placement}>
      {children}
    </MuiTooltip>
  )
}
