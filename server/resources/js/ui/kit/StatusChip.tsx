import type { ReactNode } from 'react'
import Chip from '@mui/material/Chip'

export type ChipTone = 'neutral' | 'primary' | 'success' | 'warning' | 'error'

type Props = { label: string; icon?: ReactNode; tone?: ChipTone; outlined?: boolean; href?: string; title?: string; spaced?: boolean }

export function StatusChip({ label, icon, tone = 'neutral', outlined = false, href, title, spaced }: Props) {
  const colors = {
    neutral: { backgroundColor: 'surfaceContainer', color: 'text.secondary' },
    primary: { backgroundColor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
    success: { backgroundColor: 'surfaceContainer', color: 'success.main' },
    warning: { backgroundColor: 'surfaceContainer', color: 'warning.main' },
    error: { backgroundColor: 'errorContainer.main', color: 'errorContainer.contrastText' },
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
      sx={{ ...colors[tone], height: 'auto', minHeight: 24, ...(spaced && { mb: 2 }), '& .MuiChip-label': { py: 0.25, whiteSpace: 'normal' }, '& .MuiChip-icon': { display: 'inline-flex', color: 'inherit' } }}
    />
  )
}
