import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { actionIcon, actionLabel } from './entryMenu'
import type { ActionId } from './entryActions'
import { EllipsisVerticalIcon, XIcon } from 'lucide-react'

const BAR_ACTIONS: readonly ActionId[] = ['share', 'download', 'move', 'star', 'unstar', 'restore', 'trash', 'purge']

type Props = {
  count: number
  actions: readonly ActionId[]
  onClear: () => void
  onRun: (action: ActionId) => void
  overflow: MenuEntry[]
}

export function SelectionBar({ count, actions, onClear, onRun, overflow }: Props) {
  const t = useT()
  const visible = BAR_ACTIONS.filter((action) => actions.includes(action))
  return (
    <Box role="toolbar" aria-label={t('files.selectionBar')} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, height: 40, pl: 0.5, pr: 1.5, borderRadius: 2, backgroundColor: 'secondaryContainer.main', color: 'secondaryContainer.contrastText', width: 'fit-content', maxWidth: '100%' }}>
      <IconButton icon={XIcon} label={t('files.clearSelection')} onClick={onClear} />
      <Typography variant="subtitle2" role="status" sx={{ mr: 1, whiteSpace: 'nowrap' }}>
        {t.plural('files.selected', count)}
      </Typography>
      <Box sx={{ width: '1px', height: 24, backgroundColor: 'outlineVariant', mx: 0.5 }} />
      {visible.map((action) => (
        <IconButton key={action} icon={actionIcon(action)} filled={action === 'unstar'} label={actionLabel(t, action)} onClick={() => onRun(action)} />
      ))}
      {overflow.length > 0 ? <Menu align="end" trigger={<IconButton icon={EllipsisVerticalIcon} label={t('files.moreActions')} />} entries={overflow} /> : null}
    </Box>
  )
}
