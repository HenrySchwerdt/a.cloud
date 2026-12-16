import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import { signalPath, type Signal } from '../theme/signal'
import { tokens } from '../theme/tokens'

export type ChipTone = 'neutral' | 'primary' | 'success' | 'warning' | 'error'

type Props = { label: string; icon?: ReactNode; tone?: ChipTone; signal?: Signal; outlined?: boolean; href?: string; title?: string; spaced?: boolean }

const DOTS: Record<ChipTone, string> = {
  neutral: 'textSubtle',
  primary: 'primary.main',
  success: 'success.main',
  warning: 'warning.main',
  error: 'error.main',
}

export function StatusChip({ label, icon, tone = 'neutral', signal, outlined = false, href, title, spaced }: Props) {
  const color = signal ? signalPath(signal) : DOTS[tone]
  const dot = outlined && tone === 'neutral' && !signal ? undefined : <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flex: 'none' }} />
  const leading = icon ? <Box component="span" sx={{ color: tone === 'neutral' && !signal ? 'text.secondary' : color }}>{icon}</Box> : dot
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
