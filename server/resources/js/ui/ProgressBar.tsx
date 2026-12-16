import LinearProgress from '@mui/material/LinearProgress'

type Props = {
  value: number
  label: string
  tone?: 'primary' | 'error' | 'meter'
  className?: string
}

export function ProgressBar({ value, label, tone = 'primary', className }: Props) {
  const clamped = Math.min(1, Math.max(0, value))
  const color = tone === 'error' || (tone === 'meter' && clamped >= 0.95) ? 'error' : tone === 'meter' && clamped >= 0.8 ? 'warning' : 'primary'
  return <LinearProgress className={className} variant="determinate" value={clamped * 100} color={color} aria-label={label} />
}
