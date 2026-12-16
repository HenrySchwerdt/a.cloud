import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { BoardColumnView, IssueRowView } from '@/types/api'
import { slotIndex } from '@/ui/hooks/cardDrag'
import { IconButton } from '@/ui/Button'
import { categoryTone } from '../model/meta'
import { useScope } from '../state/context'
import { openCreate } from '../state/create'
import { IssueCard } from './IssueCard'

export const COLUMN_WIDTH = 280

const DOT = { neutral: 'textSubtle', primary: 'primary.main', success: 'success.main' } as const

type Props = {
  column: BoardColumnView
  issues: IssueRowView[]
  selected: string | null
  dragged: IssueRowView | null
  start: (issue: IssueRowView) => (event: React.DragEvent) => void
  end: () => void
  drop: (column: BoardColumnView, index: number) => void
}

export function ColumnHead({ column, total }: { column: BoardColumnView; total: number }) {
  const { t, canEdit, project, lookup } = useScope()
  const exceeded = column.wipLimit !== null && total > column.wipLimit
  const status = column.statusIds[0] === undefined ? undefined : lookup.status(column.statusIds[0])
  return (
    <Box sx={{ width: COLUMN_WIDTH, flex: 'none', display: 'flex', alignItems: 'center', gap: 1, height: 40, pl: 1, pr: 0.5 }}>
      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', flex: 'none', bgcolor: DOT[categoryTone(status?.category ?? 'todo')] }} />
      <Typography noWrap component="h2" sx={{ fontSize: 13, fontWeight: 500 }}>{column.name}</Typography>
      <Typography sx={{ fontSize: 13, color: exceeded ? 'error.main' : 'text.secondary' }}>
        {column.wipLimit === null ? total : t('prj.board.wip', { n: total, limit: column.wipLimit })}
      </Typography>
      <Box sx={{ flex: 1 }} />
      {canEdit ? <IconButton small icon="add" label={t('prj.issue.create')} onClick={() => openCreate({ project: project.id, status: column.statusIds[0] ?? null })} /> : null}
    </Box>
  )
}

export function BoardColumn({ column, issues, selected, dragged, start, end, drop }: Props) {
  const [over, setOver] = useState(false)
  return (
    <Box
      onDragOver={(event) => {
        if (!dragged) return
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        drop(column, slotIndex(event, event.currentTarget, '[data-issue]'))
      }}
      sx={{ width: COLUMN_WIDTH, flex: 'none', display: 'grid', gap: 1, alignContent: 'start', p: 0.5, borderRadius: 2, bgcolor: 'surfaceContainerLow', outline: over ? '2px solid' : 'none', outlineColor: 'primary.main', outlineOffset: -2, minHeight: 160 }}
    >
      {issues.map((issue) => (
        <IssueCard key={issue.id} issue={issue} selected={selected === issue.key} dragging={dragged?.id === issue.id} onDragStart={start(issue)} onDragEnd={end} />
      ))}
    </Box>
  )
}
