import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { tokens } from './theme/tokens'

type Width = 'narrow' | 'default' | 'full'

type Props = { title?: string; lead?: string; actions?: ReactNode; width?: Width; children: ReactNode }

const widths: Record<Width, number | string> = { narrow: 720, default: tokens.layout.pageMax, full: '100%' }

export function Page({ title, lead, actions, width = 'default', children }: Props) {
  return (
    <Box className="scroll-thin" sx={{ height: '100%', overflowY: 'auto', px: { xs: 2, md: `${tokens.layout.pagePad}px` }, py: { xs: 2, md: 3 } }}>
      <Box sx={{ maxWidth: widths[width], width: '100%' }}>
        {title ? (
          <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: tokens.density.toolbar, mb: lead ? 0.5 : 2, flexWrap: 'wrap' }}>
            <Typography variant="h4" component="h1" sx={{ flex: 1, minWidth: 240 }}>
              {title}
            </Typography>
            {actions}
          </Box>
        ) : null}
        {lead ? (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {lead}
          </Typography>
        ) : null}
        {children}
      </Box>
    </Box>
  )
}
