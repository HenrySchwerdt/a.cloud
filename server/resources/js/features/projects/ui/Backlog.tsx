import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { BacklogView, IssueRowView, SprintView } from '@/types/api'
import { Button } from '@/ui/Button'
import { StatusChip } from '@/ui/kit'
import { useCardDrag, slotIndex } from '@/ui/hooks/cardDrag'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { useScope } from '../state/context'
import { openCreate } from '../state/create'
import { Row } from './BacklogRow'
import { SprintDialog } from './SprintDialog'
import { QuickFilters, applyQuick, useMe, type Quick } from './QuickFilters'
import { useCursor } from './useCursor'

type Dialog = { kind: 'start' | 'complete'; sprint: SprintView } | null

function Section({ title, sprint, issues, selected, drag, extra }: { title: string; sprint: SprintView | null; issues: IssueRowView[]; selected: string | null; drag: ReturnType<typeof useCardDrag<IssueRowView>>; extra?: React.ReactNode }) {
  const { t, canEdit, project } = useScope()
  const [over, setOver] = useState(false)
  const points = issues.reduce((sum, issue) => sum + (issue.points ?? 0), 0)
  const drop = (index: number) => {
    const moving = drag.dragged
    drag.end()
    if (!moving) return
    const others = issues.filter((issue) => issue.id !== moving.id)
    void act(() => projectsApi.move(moving.id, { sprintId: sprint?.id ?? null, afterId: others[index - 1]?.id, beforeId: others[index]?.id }))
  }
  return (
    <Box
      onDragOver={(event) => { if (drag.dragged) { event.preventDefault(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => { event.preventDefault(); setOver(false); drop(slotIndex(event, event.currentTarget, '[data-issue]')) }}
      sx={{ border: 1, borderColor: over ? 'primary.main' : 'divider', borderRadius: 2, bgcolor: 'background.paper', overflow: 'hidden' }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 1.5, pr: 1, height: 44 }}>
        <Typography component="h2" noWrap sx={{ fontWeight: 600, fontSize: 13, flex: 'none' }}>{title}</Typography>
        {sprint ? <StatusChip label={t.by(`prj.sprint.${sprint.state}`)} tone={sprint.state === 'active' ? 'primary' : 'neutral'} /> : null}
        <Typography noWrap sx={{ fontSize: 12, color: 'text.secondary', minWidth: 0 }}>{`${t.plural('prj.backlog.issues', issues.length)} · ${t('prj.backlog.points', { points })}`}</Typography>
        <Box sx={{ flex: 1 }} />
        {extra}
      </Box>
      {issues.length === 0 ? <Typography sx={{ px: 1.5, py: 1, fontSize: 13, color: 'text.secondary', borderTop: 1, borderColor: 'divider' }}>{t('prj.backlog.emptySection')}</Typography> : issues.map((issue) => <Row key={issue.id} issue={issue} selected={selected === issue.key} drag={drag} />)}
      {canEdit ? <Box sx={{ px: 0.5, py: 0.5, borderTop: 1, borderColor: 'divider' }}><Button compact variant="quiet" icon="add" onClick={() => openCreate({ project: project.id, sprint: sprint?.id ?? null })}>{t('prj.issue.create')}</Button></Box> : null}
    </Box>
  )
}

export function Backlog({ backlog, selected }: { backlog: BacklogView; selected: string | null }) {
  const { t, canEdit, project } = useScope()
  const drag = useCardDrag<IssueRowView>()
  const [dialog, setDialog] = useState<Dialog>(null)
  const open = backlog.sprints.filter((sprint) => sprint.state !== 'closed')
  const active = open.some((sprint) => sprint.state === 'active')
  const [quick, setQuick] = useState<Quick>({ mine: false, recent: false, text: '' })
  const visible = applyQuick(backlog.issues, quick, useMe())
  const ofSprint = (id: number | null) => visible.filter((issue) => issue.sprintId === id)
  useCursor(visible.map((issue) => issue.key), selected)
  return (
    <Box sx={{ px: 3, pb: 3, display: 'grid', gap: 2, alignContent: 'start' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 52, minWidth: 0, overflow: 'hidden' }}>
        <QuickFilters value={quick} onChange={setQuick} />
      </Box>
      {open.map((sprint) => (
        <Section
          key={sprint.id}
          title={sprint.name}
          sprint={sprint}
          issues={ofSprint(sprint.id)}
          selected={selected}
          drag={drag}
          extra={
            canEdit ? (
              sprint.state === 'active' ? (
                <Button compact variant="outlined" onClick={() => setDialog({ kind: 'complete', sprint })}>{t('prj.sprint.complete')}</Button>
              ) : (
                <Button compact variant="filled" disabled={active} onClick={() => setDialog({ kind: 'start', sprint })}>{t('prj.sprint.start')}</Button>
              )
            ) : null
          }
        />
      ))}
      <Section
        title={t('prj.backlog.title')}
        sprint={null}
        issues={ofSprint(null)}
        selected={selected}
        drag={drag}
        extra={canEdit ? <Button compact variant="outlined" icon="add" onClick={() => void act(() => projectsApi.createSprint(project.id, {}))}>{t('prj.sprint.create')}</Button> : null}
      />
      {dialog ? <SprintDialog kind={dialog.kind} sprint={dialog.sprint} others={open.filter((sprint) => sprint.id !== dialog.sprint.id)} onClose={() => setDialog(null)} /> : null}
    </Box>
  )
}
