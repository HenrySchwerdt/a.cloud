import MuiAvatar from '@mui/material/Avatar'
import { AVATAR_SIGNALS, signalOf, signalPath } from './theme/signal'

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

type Props = { name: string; id?: number; size?: number; label?: string }

export function Avatar({ name, size = 32, label }: Props) {
  return (
    <MuiAvatar
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      sx={{ width: size, height: size, fontSize: Math.max(Math.round(size * 0.4), 8), fontWeight: 600, letterSpacing: 0, bgcolor: signalPath(signalOf(name, AVATAR_SIGNALS)), color: 'common.white' }}
    >
      {initialsOf(name)}
    </MuiAvatar>
  )
}
