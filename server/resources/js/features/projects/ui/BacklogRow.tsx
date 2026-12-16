import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueRowView } from '@/types/api'
import type { useCardDrag } from '@/ui/hooks/cardDrag'
import { StatusChip } from '@/ui/kit'
import { categoryTone } from '../model/meta'
import { useScope } from '../state/context'
import { IssueKey, Person, PriorityIcon, TypeIcon } from './Glyphs'

export function Row({ issue, selected, drag }: { issue: IssueRowView; selected: boolean; drag: ReturnType<typeof useCardDrag<IssueRowView>> }) {
  const { lookup, open, canEdit } = useScope()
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
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, minHeight: 44, borderTop: 1, borderColor: 'divider', cursor: 'pointer', bgcolor: selected ? 'primaryContainer.main' : 'transparent', opacity: drag.dragged?.id === issue.id ? 0.4 : 1, '&:hover': { bgcolor: selected ? undefined : 'action.hover' } }}
    >
      <TypeIcon type={lookup.type(issue.typeId)} size={16} />
      <Box sx={{ width: 72, flex: 'none' }}><IssueKey value={issue.key} resolved={issue.resolved} /></Box>
      <Typography noWrap sx={{ flex: 1, fontSize: 14, textDecoration: issue.resolved ? 'line-through' : 'none' }}>{issue.summary}</Typography>
      {issue.parentKey ? <StatusChip label={issue.parentKey} outlined /> : null}
      {status ? <StatusChip label={status.name} tone={categoryTone(status.category)} /> : null}
      {issue.points !== null ? <Typography component="span" sx={{ fontSize: 12, px: 1, borderRadius: 3, bgcolor: 'action.selected' }}>{issue.points}</Typography> : null}
      <PriorityIcon value={issue.priority} />
      <Person name={issue.assigneeName} id={issue.assigneeId} size={24} />
    </Box>
  )
}
