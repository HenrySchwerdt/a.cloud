import type { DragEvent } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueRowView } from '@/types/api'
import { useScope } from '../state/context'
import { IssueKey, Person, PriorityIcon, TypeIcon } from './Glyphs'
import { Icon } from '@/ui/Icon'
import { ClockIcon } from 'lucide-react'

type Props = {
  issue: IssueRowView
  selected: boolean
  dragging: boolean
  onDragStart: (event: DragEvent) => void
  onDragEnd: () => void
}

export function IssueCard({ issue, selected, dragging, onDragStart, onDragEnd }: Props) {
  const { lookup, open, canEdit } = useScope()
  return (
    <Box
      role="button"
      tabIndex={0}
      draggable={canEdit}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={() => open(issue.key)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') open(issue.key)
      }}
      data-issue={issue.key}
      sx={{
        p: 1.5,
        borderRadius: 2,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: selected ? 'primary.main' : 'divider',
        boxShadow: selected ? 2 : 'none',
        opacity: dragging ? 0.4 : 1,
        cursor: 'pointer',
        display: 'grid',
        gap: 1,
        '&:hover': { boxShadow: 1 },
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
      }}
    >
      <Typography sx={{ fontSize: 14, lineHeight: 1.35, textDecoration: issue.resolved ? 'line-through' : 'none', overflowWrap: 'anywhere' }}>{issue.summary}</Typography>
      {issue.labels.length > 0 ? (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
          {issue.labels.slice(0, 3).map((label) => (
            <Typography key={label} component="span" sx={{ fontSize: 11, px: 0.75, borderRadius: 1, bgcolor: 'action.selected' }}>{label}</Typography>
          ))}
        </Box>
      ) : null}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <TypeIcon type={lookup.type(issue.typeId)} size={16} />
        <IssueKey value={issue.key} resolved={issue.resolved} />
        {issue.dueDate ? <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: 'text.secondary' }}><Icon icon={ClockIcon} size={14} /><Typography sx={{ fontSize: 11 }}>{issue.dueDate.slice(5)}</Typography></Box> : null}
        <Box sx={{ flex: 1 }} />
        {issue.points !== null ? <Typography component="span" sx={{ fontSize: 11, px: 0.75, borderRadius: 2, bgcolor: 'action.selected' }}>{issue.points}</Typography> : null}
        <PriorityIcon value={issue.priority} />
        <Person name={issue.assigneeName} id={issue.assigneeId} size={22} />
      </Box>
    </Box>
  )
}
