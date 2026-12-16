import type { ReactNode } from 'react'
import ListItemButton from '@mui/material/ListItemButton'

type Props = {
  href?: string
  onClick?: () => void
  children: ReactNode
  variant?: 'flush' | 'rounded' | 'compact' | 'card'
  selected?: boolean
  disabled?: boolean
  tabIndex?: number
  trailingSpace?: boolean
}

export function ListAction({ href, onClick, children, variant = 'flush', selected, disabled, tabIndex, trailingSpace }: Props) {
  const sx = {
    minHeight: variant === 'compact' ? 48 : 56,
    borderRadius: variant === 'rounded' ? '12px' : 0,
    gap: variant === 'flush' ? 2 : undefined,
    ...(variant === 'card' && { py: 1.5, pr: trailingSpace ? 30 : 16, alignItems: 'flex-start' }),
  }
  if (href) return <ListItemButton href={href} onClick={onClick} selected={selected} disabled={disabled} tabIndex={tabIndex} sx={sx}>{children}</ListItemButton>
  return (
    <ListItemButton component="div" onClick={onClick} selected={selected} disabled={disabled} tabIndex={tabIndex} sx={sx}>
      {children}
    </ListItemButton>
  )
}
