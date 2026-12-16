import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { BoardColumnView, BoardView, IssueRowView } from '@/types/api'
import { Select } from '@/ui/kit'
import { useCardDrag } from '@/ui/hooks/cardDrag'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { choose } from '../model/choose'
import { useScope } from '../state/context'
import { BoardColumn } from './BoardColumn'
import { Person } from './Glyphs'
import { useCursor } from './useCursor'
import { QuickFilters, applyQuick, useMe, type Quick } from './QuickFilters'

const GROUPS = ['none', 'assignee', 'priority', 'epic'] as const
type Group = (typeof GROUPS)[number]

function lanesOf(issues: IssueRowView[], group: Group, none: string): { id: string; title: string; issues: IssueRowView[] }[] {
  if (group === 'none') return [{ id: 'all', title: '', issues }]
  const keyOf = (issue: IssueRowView) => (group === 'assignee' ? (issue.assigneeName ?? none) : group === 'priority' ? String(issue.priority) : (issue.parentKey ?? none))
  const map = new Map<string, IssueRowView[]>()
  issues.forEach((issue) => map.set(keyOf(issue), [...(map.get(keyOf(issue)) ?? []), issue]))
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, list]) => ({ id, title: group === 'priority' ? `P${id}` : id, issues: list }))
}

export function Board({ board, selected }: { board: BoardView; selected: string | null }) {
  const { t, config } = useScope()
  const [quick, setQuick] = useState<Quick>({ mine: false, recent: false, text: '' })
  const [group, setGroup] = useState<Group>('none')
  const drag = useCardDrag<IssueRowView>()
  const me = useMe()
  const visible = applyQuick(board.issues, quick, me)
  useCursor(visible.map((issue) => issue.key), selected)
  const columnOf = (column: BoardColumnView) => visible.filter((issue) => column.statusIds.includes(issue.statusId))
  const drop = (lane: IssueRowView[]) => (column: BoardColumnView, index: number) => {
    const moving = drag.dragged
    drag.end()
    if (!moving) return
    const others = lane.filter((issue) => column.statusIds.includes(issue.statusId) && issue.id !== moving.id)
    const status = column.statusIds.includes(moving.statusId) ? undefined : column.statusIds[0]
    void act(() => projectsApi.move(moving.id, { statusId: status, afterId: others[index - 1]?.id, beforeId: others[index]?.id }))
  }
  const lanes = lanesOf(visible, group, t('prj.unassigned'))
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <QuickFilters value={quick} onChange={setQuick} />
        <Box sx={{ flex: 1 }} />
        {board.sprint ? <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>{board.sprint.name}</Typography> : null}
        <Select label={t('prj.board.group')} value={group} width={170} pill options={[
          { value: 'none', label: t('prj.group.none') },
          { value: 'assignee', label: t('prj.group.assignee') },
          { value: 'priority', label: t('prj.group.priority') },
          { value: 'epic', label: t('prj.group.epic') },
        ]} onChange={(value) => setGroup(choose(GROUPS, value) ?? 'none')} />
      </Box>
      {lanes.map((lane) => (
        <Box key={lane.id} sx={{ display: 'grid', gap: 1 }}>
          {lane.title ? <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{group === 'assignee' && lane.issues[0]?.assigneeName ? <Person name={lane.issues[0].assigneeName} id={lane.issues[0].assigneeId} size={20} /> : null}<Typography sx={{ fontWeight: 500, fontSize: 14 }}>{lane.title}</Typography><Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{lane.issues.length}</Typography></Box> : null}
          <Box sx={{ display: 'flex', gap: 1.5, overflowX: 'auto', pb: 1, alignItems: 'stretch' }}>
            {config.columns.map((column) => (
              <BoardColumn key={column.id} column={column} issues={lane.issues.filter((issue) => column.statusIds.includes(issue.statusId))} total={columnOf(column).length} selected={selected} dragged={drag.dragged} start={drag.start} end={drag.end} drop={drop(lane.issues)} />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
