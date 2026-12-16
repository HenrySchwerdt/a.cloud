import MuiAvatar from '@mui/material/Avatar'

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

const HUES = [
  ['#d3e3fd', '#041e49'],
  ['#c4eed0', '#072711'],
  ['#ffe0b2', '#3e2300'],
  ['#f9dedc', '#410e0b'],
  ['#e8def8', '#1d192b'],
  ['#c2e7ff', '#001d35'],
  ['#ffd8e4', '#31111d'],
  ['#e1e3e1', '#1f1f1f'],
] as const

type Props = { name: string; id?: number; size?: number; label?: string }

export function Avatar({ name, id = 0, size = 32, label }: Props) {
  const [background, color] = HUES[Math.abs(id) % HUES.length] ?? HUES[0]
  return (
    <MuiAvatar
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      sx={{ width: size, height: size, fontSize: Math.round(size * 0.42), bgcolor: background, color }}
    >
      {initialsOf(name)}
    </MuiAvatar>
  )
}
