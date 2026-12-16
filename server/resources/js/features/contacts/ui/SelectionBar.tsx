import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { ToolbarButton } from '@/ui/kit'
import { useContactsT } from '../messages'
import { ContactsIcon } from './ContactsIcon'

type Props = {
  count: number
  total: number | null
  allSelected: boolean
  labelEntries: MenuEntry[]
  canMerge: boolean
  canWrite: boolean
  onClear: () => void
  onSelectAll: () => void
  onExport: () => void
  onMerge: () => void
  onDelete: () => void
}

export function SelectionBar({ count, total, allSelected, labelEntries, canMerge, canWrite, onClear, onSelectAll, onExport, onMerge, onDelete }: Props) {
  const t = useContactsT()
  return (
    <Box role="toolbar" aria-label={t('con.selection.bar')} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 48, px: { xs: 0.5, sm: 1.5 }, bgcolor: 'secondaryContainer.main', color: 'secondaryContainer.contrastText', borderRadius: { xs: 0, sm: '16px' }, mx: { sm: 1 } }}>
      <IconButton icon="close" label={t('con.selection.clear')} onClick={onClear} />
      <Typography component="h1" sx={{ fontSize: 16, fontWeight: 500, mr: 1 }} aria-live="polite">{t.plural('con.selection.count', count)}</Typography>
      {!allSelected && total !== null && count < total ? <ToolbarButton label={t('con.selection.all', { n: total })} text={t('con.selection.all', { n: total })} onClick={onSelectAll} /> : null}
      <Box sx={{ flex: 1 }} />
      {canWrite ? <Menu trigger={<ToolbarButton icon={<ContactsIcon name="label" size={22} />} label={t('con.labels.manage')} menu />} entries={labelEntries} align="end" /> : null}
      {canMerge ? <ToolbarButton icon={<ContactsIcon name="merge" size={22} />} label={t('con.merge.selected')} onClick={onMerge} /> : null}
      <ToolbarButton icon={<ContactsIcon name="download" size={22} />} label={t('con.export.selected')} onClick={onExport} />
      {canWrite ? <ToolbarButton icon={<ContactsIcon name="delete" size={22} />} label={t('con.delete')} onClick={onDelete} /> : null}
    </Box>
  )
}
