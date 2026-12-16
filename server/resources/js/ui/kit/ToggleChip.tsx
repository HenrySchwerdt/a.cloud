import Chip from '@mui/material/Chip'

type Props = { label: string; pressed: boolean; onChange: (pressed: boolean) => void }

export function ToggleChip({ label, pressed, onChange }: Props) {
  return (
    <Chip
      clickable
      aria-pressed={pressed}
      variant="outlined"
      label={label}
      onClick={() => onChange(!pressed)}
      sx={{ flex: 'none', ...(pressed && { bgcolor: 'primaryContainer.main', borderColor: 'primary.main', color: 'primaryContainer.contrastText', '&.MuiChip-clickable:hover': { bgcolor: 'primaryContainer.main' } }) }}
    />
  )
}
