import type { DragEvent } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueRowView } from '@/types/api'
import { labelSignal } from '../model/meta'
import { useScope } from '../state/context'
import { Badge, IssueKey, Person, PriorityIcon, TypeIcon } from './Glyphs'
import { Icon } from '@/ui/Icon'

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
      aria-current={selected ? 'true' : undefined}
      sx={{
        px: 1.5,
        py: 1,
        borderRadius: 2,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: selected ? 'primary.main' : 'divider',
        boxShadow: 1,
        opacity: dragging ? 0.4 : 1,
        cursor: 'pointer',
        display: 'grid',
        gap: 1,
        outline: 'none',
        transition: 'border-color 120ms, box-shadow 120ms',
        '&:hover': { borderColor: selected ? 'primary.main' : 'outline' },
        '&:focus-visible': { borderColor: 'primary.main', boxShadow: '0 0 0 3px color-mix(in srgb, var(--mui-palette-primary-main) 28%, transparent)' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 20 }}>
        <TypeIcon type={lookup.type(issue.typeId)} size={16} />
        <IssueKey value={issue.key} />
        <Box sx={{ flex: 1 }} />
        <Person name={issue.assigneeName} id={issue.assigneeId} size={20} />
      </Box>
      <Typography sx={{ fontSize: 13, fontWeight: 500, lineHeight: '18px', color: issue.resolved ? 'text.secondary' : 'text.primary', textDecoration: issue.resolved ? 'line-through' : 'none', overflowWrap: 'anywhere' }}>{issue.summary}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', minHeight: 20 }}>
        <PriorityIcon value={issue.priority} framed />
        {issue.points !== null ? <Badge>{issue.points}</Badge> : null}
        {issue.dueDate ? <Badge><Icon name="schedule" size={12} />{issue.dueDate.slice(5)}</Badge> : null}
        {issue.labels.slice(0, 3).map((label) => <Badge key={label} dot={labelSignal(label)}>{label}</Badge>)}
      </Box>
    </Box>
  )
}
