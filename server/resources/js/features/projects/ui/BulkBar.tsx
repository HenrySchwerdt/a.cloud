import type { WorkflowStatusView } from '@/types/api'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Button } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { notify } from '@/ui/hooks/snackbar'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'
import { PRIORITIES } from '../model/meta'
import { Trash2Icon } from 'lucide-react'

type Props = { ids: number[]; statuses: WorkflowStatusView[]; onDone: () => void }

export function BulkBar({ ids, statuses, onDone }: Props) {
  const t = useProjectsT()
  const run = async (body: { statusId?: number; patch?: { priority: number }; delete: boolean }) => {
    const result = await act(() => projectsApi.bulk({ ids, ...body }), 'result')
    if (result) {
      notify(t('prj.bulk.done', { changed: result.changed, failed: result.failed }))
      onDone()
    }
  }
  const status: MenuEntry[] = statuses.map((entry) => ({ id: `s${entry.id}`, label: entry.name, onSelect: () => void run({ statusId: entry.id, delete: false }) }))
  const priority: MenuEntry[] = PRIORITIES.map((entry) => ({ id: `p${entry.value}`, label: t(entry.key), onSelect: () => void run({ patch: { priority: entry.value }, delete: false }) }))
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{t('prj.bulk.selected', { n: ids.length })}</Typography>
      <Menu trigger={<Button variant="tonal">{t('prj.field.status')}</Button>} entries={status} />
      <Menu trigger={<Button variant="tonal">{t('prj.field.priority')}</Button>} entries={priority} />
      <Button variant="text" icon={Trash2Icon} onClick={() => void run({ delete: true })}>{t('prj.delete')}</Button>
    </Box>
  )
}
