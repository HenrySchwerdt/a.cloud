import Chip from '@mui/material/Chip'

type Props = { label: string; selected?: boolean; onClick?: () => void; onDelete?: () => void }

export function TagChip({ label, selected, onClick, onDelete }: Props) {
  return <Chip size="small" label={label} clickable={onClick !== undefined} color={selected ? 'primary' : 'default'} variant={selected ? 'filled' : 'outlined'} onClick={onClick} onDelete={onDelete} />
}
