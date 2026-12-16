import type { ReactElement } from 'react'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { isFiltering, KIND_OPTIONS, MODIFIED_OPTIONS, noFilters, ownersOf, type Filters } from './filters'

type Props = { entries: readonly FileEntry[]; filters: Filters; onChange: (filters: Filters) => void }

type ChipProps = { label: string; value: string | null; entries: MenuEntry[]; onClear: () => void }

function FilterChip({ label, value, entries, onClear }: ChipProps): ReactElement {
  const active = value !== null
  return (
    <Menu
      trigger={
        <Chip
          clickable
          variant={active ? 'filled' : 'outlined'}
          label={
            <Stack direction="row" component="span" sx={{ alignItems: 'center', gap: 0.5 }}>
              {value ?? label}
              {active ? null : <Icon name="arrow_drop_down" size={20} />}
            </Stack>
          }
          onDelete={active ? onClear : undefined}
          sx={active ? { backgroundColor: 'secondaryContainer.main', color: 'secondaryContainer.contrastText', borderColor: 'transparent', '&:hover': { backgroundColor: 'secondaryContainer.main' } } : undefined}
        />
      }
      entries={entries}
    />
  )
}

export function FilterChips({ entries, filters, onChange }: Props) {
  const t = useT()
  const owners = ownersOf(entries)
  const kindEntries: MenuEntry[] = KIND_OPTIONS.map((kind) => ({ id: kind, label: t(`files.filter.kind.${kind}`), checked: filters.kind === kind, onSelect: () => onChange({ ...filters, kind }) }))
  const ownerEntries: MenuEntry[] = owners.map((owner) => ({ id: String(owner.id), label: owner.name, checked: filters.owner === owner.id, onSelect: () => onChange({ ...filters, owner: owner.id }) }))
  const whenEntries: MenuEntry[] = MODIFIED_OPTIONS.map((when) => ({ id: when, label: t(`files.filter.when.${when}`), checked: filters.modified === when, onSelect: () => onChange({ ...filters, modified: when }) }))
  const ownerName = owners.find((owner) => owner.id === filters.owner)?.name ?? null
  return (
    <Stack direction="row" role="group" aria-label={t('files.filter.type')} sx={{ gap: 1, px: 2, pb: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
      <FilterChip label={t('files.filter.type')} value={filters.kind ? t(`files.filter.kind.${filters.kind}`) : null} entries={kindEntries} onClear={() => onChange({ ...filters, kind: null })} />
      <FilterChip label={t('files.filter.people')} value={ownerName} entries={ownerEntries} onClear={() => onChange({ ...filters, owner: null })} />
      <FilterChip label={t('files.filter.modified')} value={filters.modified ? t(`files.filter.when.${filters.modified}`) : null} entries={whenEntries} onClear={() => onChange({ ...filters, modified: null })} />
      {isFiltering(filters) ? <Chip variant="outlined" label={t('files.filter.reset')} onClick={() => onChange(noFilters)} sx={{ border: 0 }} /> : null}
    </Stack>
  )
}
