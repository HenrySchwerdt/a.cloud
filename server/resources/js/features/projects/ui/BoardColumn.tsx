import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { BoardColumnView, IssueRowView } from '@/types/api'
import { slotIndex } from '@/ui/hooks/cardDrag'
import { IconButton } from '@/ui/Button'
import { useScope } from '../state/context'
import { openCreate } from '../state/create'
import { IssueCard } from './IssueCard'
import { PlusIcon } from 'lucide-react'

type Props = {
  column: BoardColumnView
  issues: IssueRowView[]
  total: number
  selected: string | null
  dragged: IssueRowView | null
  start: (issue: IssueRowView) => (event: React.DragEvent) => void
  end: () => void
  drop: (column: BoardColumnView, index: number) => void
}

export function BoardColumn({ column, issues, total, selected, dragged, start, end, drop }: Props) {
  const { t, canEdit, project } = useScope()
  const [over, setOver] = useState(false)
  const exceeded = column.wipLimit !== null && total > column.wipLimit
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
      sx={{ width: 300, flex: 'none', display: 'flex', flexDirection: 'column', borderRadius: 2, bgcolor: exceeded ? 'error.container' : 'action.hover', outline: over ? '2px solid' : 'none', outlineColor: 'primary.main', minHeight: 120 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1 }}>
        <Typography sx={{ fontSize: 12, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.3px', color: 'text.secondary' }}>{column.name}</Typography>
        <Typography sx={{ fontSize: 12, color: exceeded ? 'error.main' : 'text.secondary' }}>
          {column.wipLimit === null ? total : t('prj.board.wip', { n: total, limit: column.wipLimit })}
        </Typography>
        <Box sx={{ flex: 1 }} />
        {canEdit ? <IconButton small icon={PlusIcon} label={t('prj.issue.create')} onClick={() => openCreate({ project: project.id, status: column.statusIds[0] ?? null })} /> : null}
      </Box>
      <Box sx={{ display: 'grid', gap: 1, p: 1, pt: 0, alignContent: 'start', flex: 1 }}>
        {issues.map((issue) => (
          <IssueCard key={issue.id} issue={issue} selected={selected === issue.key} dragging={dragged?.id === issue.id} onDragStart={start(issue)} onDragEnd={end} />
        ))}
      </Box>
    </Box>
  )
}
