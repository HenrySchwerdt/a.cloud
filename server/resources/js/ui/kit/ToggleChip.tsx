import Chip from '@mui/material/Chip'

type Props = { label: string; pressed: boolean; onChange: (pressed: boolean) => void }

export function ToggleChip({ label, pressed, onChange }: Props) {
  return <Chip clickable aria-pressed={pressed} color={pressed ? 'primary' : 'default'} variant={pressed ? 'filled' : 'outlined'} label={label} onClick={() => onChange(!pressed)} />
}
