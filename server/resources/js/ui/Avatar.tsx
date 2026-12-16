import MuiAvatar from '@mui/material/Avatar'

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
      sx={{ width: size, height: size, fontSize: Math.round(size * 0.42), bgcolor: 'surfaceContainerHighest', color: 'text.primary' }}
    >
      {initialsOf(name)}
    </MuiAvatar>
  )
}
