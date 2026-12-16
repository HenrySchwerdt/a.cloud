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
import { BoardColumn, ColumnHead } from './BoardColumn'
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
  const row = { display: 'flex', gap: 1.5, width: 'max-content', minWidth: '100%' }
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 3, height: 52, flex: 'none', minWidth: 0, overflow: 'hidden' }}>
        <QuickFilters value={quick} onChange={setQuick} />
        <Box sx={{ flex: 1 }} />
        {board.sprint ? <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary', minWidth: 0 }}>{board.sprint.name}</Typography> : null}
        <Select label={t('prj.board.group')} value={group} width={140} pill options={[
          { value: 'none', label: t('prj.group.none') },
          { value: 'assignee', label: t('prj.group.assignee') },
          { value: 'priority', label: t('prj.group.priority') },
          { value: 'epic', label: t('prj.group.epic') },
        ]} onChange={(value) => setGroup(choose(GROUPS, value) ?? 'none')} />
      </Box>
      <Box className="scroll-thin" sx={{ flex: 1, minHeight: 0, overflow: 'auto', px: 3, pb: 3 }}>
        <Box sx={{ ...row, position: 'sticky', top: 0, zIndex: 1, bgcolor: 'background.paper' }}>
          {config.columns.map((column) => <ColumnHead key={column.id} column={column} total={columnOf(column).length} />)}
        </Box>
        <Box sx={{ display: 'grid', gap: 2, width: 'max-content', minWidth: '100%' }}>
          {lanes.map((lane) => (
            <Box key={lane.id} sx={{ display: 'grid', gap: 1 }}>
              {lane.title ? (
                <Box sx={{ position: 'sticky', left: 0, display: 'flex', alignItems: 'center', gap: 1, height: 32, width: 'max-content' }}>
                  {group === 'assignee' && lane.issues[0]?.assigneeName ? <Person name={lane.issues[0].assigneeName} id={lane.issues[0].assigneeId} size={20} /> : null}
                  <Typography sx={{ fontWeight: 600, fontSize: 13 }}>{lane.title}</Typography>
                  <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{lane.issues.length}</Typography>
                </Box>
              ) : null}
              <Box sx={{ ...row, alignItems: 'stretch' }}>
                {config.columns.map((column) => (
                  <BoardColumn key={column.id} column={column} issues={lane.issues.filter((issue) => column.statusIds.includes(issue.statusId))} selected={selected} dragged={drag.dragged} start={drag.start} end={drag.end} drop={drop(lane.issues)} />
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  )
}
