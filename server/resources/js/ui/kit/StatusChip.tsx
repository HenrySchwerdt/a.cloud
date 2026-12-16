import type { ReactNode } from 'react'
import Chip from '@mui/material/Chip'

export type ChipTone = 'neutral' | 'primary' | 'success' | 'warning' | 'error'

type Props = { label: string; icon?: ReactNode; tone?: ChipTone; outlined?: boolean; href?: string; title?: string; spaced?: boolean }

export function StatusChip({ label, icon, tone = 'neutral', outlined = false, href, title, spaced }: Props) {
  const colors = {
    neutral: 'text.secondary',
    primary: 'primary.main',
    success: 'success.main',
    warning: 'warning.main',
    error: 'error.main',
  }
  return (
    <Chip
      size="small"
      label={label}
      icon={icon ? <span>{icon}</span> : undefined}
      component={href ? 'a' : 'div'}
      href={href}
      clickable={Boolean(href)}
      title={title}
      variant={outlined ? 'outlined' : 'filled'}
      sx={{ color: colors[tone], backgroundColor: 'transparent', border: '1px solid', borderColor: 'divider', height: 'auto', minHeight: 24, ...(spaced && { mb: 2 }), '& .MuiChip-label': { py: 0.25, whiteSpace: 'normal' }, '& .MuiChip-icon': { display: 'inline-flex', color: 'inherit' } }}
    />
  )
}
