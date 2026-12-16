import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import { tokens } from '../theme/tokens'

export type ChipTone = 'neutral' | 'primary' | 'success' | 'warning' | 'error'

type Props = { label: string; icon?: ReactNode; tone?: ChipTone; outlined?: boolean; href?: string; title?: string; spaced?: boolean }

const DOTS: Record<ChipTone, string> = {
  neutral: 'textSubtle',
  primary: 'primary.main',
  success: 'success.main',
  warning: 'warning.main',
  error: 'error.main',
}

export function StatusChip({ label, icon, tone = 'neutral', outlined = false, href, title, spaced }: Props) {
  const dot = outlined && tone === 'neutral' ? undefined : <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: DOTS[tone], flex: 'none' }} />
  const leading = icon ? <Box component="span" sx={{ color: tone === 'neutral' ? 'text.secondary' : DOTS[tone] }}>{icon}</Box> : dot
  return (
    <Chip
      size="small"
      label={label}
      icon={leading}
      component={href ? 'a' : 'div'}
      href={href}
      clickable={Boolean(href)}
      title={title}
      sx={{
        color: 'text.primary',
        bgcolor: 'surfaceContainer',
        height: 'auto',
        minHeight: tokens.density.chip,
        maxWidth: '100%',
        flex: 'none',
        ...(spaced && { mb: 2 }),
        '& .MuiChip-label': { py: '3px', px: 0.75, lineHeight: '16px', whiteSpace: 'normal' },
        '& .MuiChip-icon': { display: 'inline-flex', alignItems: 'center', color: 'inherit', ml: 0.75, mr: -0.25, '& .MuiSvgIcon-root': { fontSize: 14 } },
      }}
    />
  )
}
