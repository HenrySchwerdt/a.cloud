import { Button } from '@/ui/Button'
import Stack from '@mui/material/Stack'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import type { MenuEntry } from '@/ui/Menu'
import { FilterChip } from '@/ui/kit'
import { isFiltering, KIND_OPTIONS, MODIFIED_OPTIONS, noFilters, ownersOf, placesOf, type Filters } from './filters'
import { ClockIcon, FileTextIcon, FolderIcon, UserIcon } from 'lucide-react'

type Props = { flush?: boolean; places?: boolean; entries: readonly FileEntry[]; filters: Filters; onChange: (filters: Filters) => void }

export function FilterChips({ flush, places, entries, filters, onChange }: Props) {
  const t = useT()
  const owners = ownersOf(entries)
  const kindEntries: MenuEntry[] = KIND_OPTIONS.map((kind) => ({ id: kind, label: t(`files.filter.kind.${kind}`), checked: filters.kind === kind, onSelect: () => onChange({ ...filters, kind }) }))
  const ownerEntries: MenuEntry[] = owners.map((owner) => ({ id: String(owner.id), label: owner.name, checked: filters.owner === owner.id, onSelect: () => onChange({ ...filters, owner: owner.id }) }))
  const whenEntries: MenuEntry[] = MODIFIED_OPTIONS.map((when) => ({ id: when, label: t(`files.filter.when.${when}`), checked: filters.modified === when, onSelect: () => onChange({ ...filters, modified: when }) }))
  const placeList = places ? placesOf(entries) : []
  const placeEntries: MenuEntry[] = placeList.map((place) => ({ id: place.key, label: place.name, checked: filters.place === place.key, onSelect: () => onChange({ ...filters, place: place.key }) }))
  const placeName = placeList.find((place) => place.key === filters.place)?.name ?? null
  const ownerName = owners.find((owner) => owner.id === filters.owner)?.name ?? null
  return (
    <Stack direction="row" role="group" aria-label={t('files.home.filters')} sx={{ gap: 1, px: flush ? 0 : 2, pb: flush ? 0 : 1, flexWrap: 'wrap', alignItems: 'center' }}>
      <FilterChip icon={FileTextIcon} label={t('files.filter.type')} value={filters.kind ? t(`files.filter.kind.${filters.kind}`) : null} entries={kindEntries} onClear={() => onChange({ ...filters, kind: null })} />
      <FilterChip icon={UserIcon} label={t('files.filter.people')} value={ownerName} entries={ownerEntries} onClear={() => onChange({ ...filters, owner: null })} />
      <FilterChip icon={ClockIcon} label={t('files.filter.modified')} value={filters.modified ? t(`files.filter.when.${filters.modified}`) : null} entries={whenEntries} onClear={() => onChange({ ...filters, modified: null })} />
      {places ? <FilterChip icon={FolderIcon} label={t('files.filter.place')} value={placeName} entries={placeEntries} onClear={() => onChange({ ...filters, place: null })} /> : null}
      {isFiltering(filters) ? <Button compact onClick={() => onChange(noFilters)}>{t('files.filter.reset')}</Button> : null}
    </Stack>
  )
}
