import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueRowView } from '@/types/api'
import type { useCardDrag } from '@/ui/hooks/cardDrag'
import { StatusChip } from '@/ui/kit'
import { statusSignal } from '../model/meta'
import { useScope } from '../state/context'
import { Icon } from '@/ui/Icon'
import { Badge, IssueKey, Person, PriorityIcon, TypeIcon } from './Glyphs'

export function Row({ issue, selected, drag }: { issue: IssueRowView; selected: boolean; drag: ReturnType<typeof useCardDrag<IssueRowView>> }) {
  const { lookup, open, canEdit, config } = useScope()
  const status = lookup.status(issue.statusId)
  return (
    <Box
      data-issue={issue.key}
      role="button"
      tabIndex={0}
      draggable={canEdit}
      onDragStart={drag.start(issue)}
      onDragEnd={drag.end}
      onClick={() => open(issue.key)}
      onKeyDown={(event) => { if (event.key === 'Enter') open(issue.key) }}
      aria-current={selected ? 'true' : undefined}
      sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 1.5, pr: 1.5, height: 36, borderTop: 1, borderColor: 'divider', cursor: 'pointer', outline: 'none', bgcolor: selected ? 'primaryContainer.main' : 'transparent', opacity: drag.dragged?.id === issue.id ? 0.4 : 1, '&:hover': { bgcolor: selected ? undefined : 'action.hover' }, '&:focus-visible': { bgcolor: selected ? 'primaryContainer.main' : 'action.hover', boxShadow: 'inset 2px 0 0 var(--mui-palette-primary-main)' } }}
    >
      <PriorityIcon value={issue.priority} />
      <Box sx={{ width: 64, flex: 'none' }}><IssueKey value={issue.key} /></Box>
      <TypeIcon type={lookup.type(issue.typeId)} size={16} />
      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 13, color: issue.resolved ? 'text.secondary' : 'text.primary', textDecoration: issue.resolved ? 'line-through' : 'none' }}>{issue.summary}</Typography>
      {issue.parentKey ? <StatusChip label={issue.parentKey} icon={<Icon name="bolt" size={14} />} /> : null}
      {status ? <StatusChip label={status.name} signal={statusSignal(status, config.statuses)} /> : null}
      <Box sx={{ width: 28, display: 'flex', justifyContent: 'flex-end', flex: 'none' }}>{issue.points !== null ? <Badge>{issue.points}</Badge> : null}</Box>
      <Person name={issue.assigneeName} id={issue.assigneeId} size={20} />
    </Box>
  )
}
