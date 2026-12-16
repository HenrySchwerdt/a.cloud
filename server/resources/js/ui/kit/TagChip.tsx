import Chip from '@mui/material/Chip'

type Props = { label: string; selected?: boolean; onClick?: () => void; onDelete?: () => void }

export function TagChip({ label, selected, onClick, onDelete }: Props) {
  return (
    <Chip
      size="small"
      label={label}
      clickable={onClick !== undefined}
      onClick={onClick}
      onDelete={onDelete}
      sx={selected ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '&.MuiChip-clickable:hover': { bgcolor: 'primaryContainer.main' } } : undefined}
    />
  )
}
