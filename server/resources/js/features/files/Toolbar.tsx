import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import { Button, IconButton } from '@/ui/Button'
import { SegmentedIcons } from '@/ui/kit'
import { useT } from '@/i18n'
import { Menu } from '@/ui/Menu'
import type { SortKey, Sorting } from './viewState'
import { ArrowDownIcon, ArrowUpIcon, InfoIcon, LayoutGridIcon, ListIcon } from 'lucide-react'

type Props = {
  lead: ReactNode
  layout: 'list' | 'grid'
  onLayout: (layout: 'list' | 'grid') => void
  sorting: Sorting
  onSort: (key: SortKey) => void
  panelOpen: boolean
  onTogglePanel: () => void
  extra?: ReactNode
}

export function Toolbar({ lead, layout, onLayout, sorting, onSort, panelOpen, onTogglePanel, extra }: Props) {
  const t = useT()
  const sortLabels: Record<SortKey, string> = { name: t('files.col.name'), modified: t('files.col.modified'), size: t('files.col.size') }
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 56, px: 2, flex: 'none' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>{lead}</Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {extra}
        <Menu
            align="end"
            trigger={
              <Box sx={{ display: layout === 'grid' ? 'inline-flex' : { xs: 'inline-flex', sm: 'none' } }}>
                <Button variant="outlined" compact endIcon={sorting.dir === 'asc' ? ArrowUpIcon : ArrowDownIcon}>{sortLabels[sorting.key]}</Button>
              </Box>
            }
            entries={(['name', 'modified', 'size'] as const).map((key) => ({ id: key, label: sortLabels[key], checked: sorting.key === key, onSelect: () => onSort(key) }))}
          />
        <SegmentedIcons
          label={t('files.layout')}
          items={[
            { id: 'list', icon: ListIcon, label: t('files.layout.list'), selected: layout === 'list' },
            { id: 'grid', icon: LayoutGridIcon, label: t('files.layout.grid'), selected: layout === 'grid' },
          ]}
          onPick={(next) => { if (next === 'list' || next === 'grid') onLayout(next) }}
        />
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <IconButton icon={InfoIcon} aria-pressed={panelOpen} label={t('files.action.details')} tipAlign="end" onClick={onTogglePanel} />
        </Box>
      </Box>
    </Box>
  )
}
