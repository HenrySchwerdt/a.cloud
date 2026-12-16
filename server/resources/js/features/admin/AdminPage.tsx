import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

type Props = { title: string; lead?: string; actions?: ReactNode; children: ReactNode }

export function AdminPage({ title, lead, actions, children }: Props) {
  return (
    <Box className="scroll-thin" sx={{ height: '100%', overflowY: 'auto', px: { xs: 2, md: 4 }, py: { xs: 2, md: 3 } }}>
      <Box component="header" sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 240 }}>
          <Typography variant="h5" component="h1">
            {title}
          </Typography>
          {lead ? (
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              {lead}
            </Typography>
          ) : null}
        </Box>
        {actions}
      </Box>
      {children}
    </Box>
  )
}
