import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Menu } from '@/ui/Menu'
import type { SortKey, Sorting } from './viewState'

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
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 64, px: 2, flex: 'none' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>{lead}</Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {extra}
        <Menu
            align="end"
            trigger={
              <Button variant="outlined" size="small" color="inherit" endIcon={<Icon name={sorting.dir === 'asc' ? 'arrow_upward' : 'arrow_downward'} size={18} />} sx={{ display: layout === 'grid' ? 'inline-flex' : { xs: 'inline-flex', sm: 'none' }, borderColor: 'outline', color: 'text.secondary' }}>
                {sortLabels[sorting.key]}
              </Button>
            }
            entries={(['name', 'modified', 'size'] as const).map((key) => ({ id: key, label: sortLabels[key], checked: sorting.key === key, onSelect: () => onSort(key) }))}
          />
        <ToggleButtonGroup exclusive size="small" value={layout} aria-label={t('files.layout')} onChange={(_event, next: 'list' | 'grid' | null) => (next ? onLayout(next) : undefined)}>
          <ToggleButton value="list" aria-label={t('files.layout.list')} sx={{ width: 52 }}>
            {layout === 'list' ? <Icon name="check" size={18} /> : null}
            <Icon name="view_list" size={20} />
          </ToggleButton>
          <ToggleButton value="grid" aria-label={t('files.layout.grid')} sx={{ width: 52 }}>
            {layout === 'grid' ? <Icon name="check" size={18} /> : null}
            <Icon name="grid_view" size={20} />
          </ToggleButton>
        </ToggleButtonGroup>
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <IconButton icon="info" filled={panelOpen} aria-pressed={panelOpen} label={t('files.action.details')} tipAlign="end" onClick={onTogglePanel} />
        </Box>
      </Box>
    </Box>
  )
}
