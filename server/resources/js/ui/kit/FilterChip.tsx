import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import { Icon, type LucideIcon } from '../Icon'
import { tokens } from '../theme/tokens'
import { Menu, type MenuEntry } from '../Menu'
import { ChevronDownIcon } from 'lucide-react'

type Props = { label: string; icon?: LucideIcon; value: string | null; entries: MenuEntry[]; onClear: () => void }

export function FilterChip({ label, icon, value, entries, onClear }: Props) {
  const active = value !== null
  return (
    <Menu
      trigger={
        <Chip
          clickable
          aria-label={active ? `${label}: ${value}` : label}
          label={
            <Stack direction="row" component="span" sx={{ alignItems: 'center', gap: 0.5 }}>
              {icon ? <Icon icon={icon} size={18} /> : null}
              {value ?? label}
              {active ? null : <Icon icon={ChevronDownIcon} size={20} />}
            </Stack>
          }
          onDelete={active ? onClear : undefined}
          sx={{
            height: tokens.density.dense,
            borderRadius: 2,
            border: '1px solid',
            borderColor: active ? 'primary.main' : 'outlineVariant',
            backgroundColor: active ? 'primaryContainer.main' : 'background.paper',
            color: active ? 'primaryContainer.contrastText' : 'text.primary',
            '& .MuiChip-label': { px: 1 },
            '&:hover': { backgroundColor: active ? 'primaryContainer.main' : 'action.hover' },
            '@media (pointer: coarse)': { height: 44 },
          }}
        />
      }
      entries={entries}
    />
  )
}
