import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import { Icon, type IconName } from '../Icon'
import { Menu, type MenuEntry } from '../Menu'

type Props = { label: string; icon?: IconName; value: string | null; entries: MenuEntry[]; onClear: () => void }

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
              {icon ? <Icon name={icon} size={18} /> : null}
              {value ?? label}
              {active ? null : <Icon name="arrow_drop_down" size={20} />}
            </Stack>
          }
          onDelete={active ? onClear : undefined}
          sx={{
            height: 36,
            borderRadius: '999px',
            border: 0,
            backgroundColor: active ? 'secondaryContainer.main' : 'surfaceContainer',
            color: active ? 'secondaryContainer.contrastText' : 'text.secondary',
            '& .MuiChip-label': { px: 1.5 },
            '&:hover': { backgroundColor: active ? 'secondaryContainer.main' : 'surfaceContainerHigh' },
            '@media (pointer: coarse)': { height: 44 },
          }}
        />
      }
      entries={entries}
    />
  )
}
