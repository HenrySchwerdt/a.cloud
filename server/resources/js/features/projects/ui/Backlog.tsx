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
import { useCursor } from './useCursor'
import { PlusIcon } from 'lucide-react'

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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, bgcolor: 'action.hover' }}>
        <Typography component="h2" sx={{ fontWeight: 500, fontSize: 15 }}>{title}</Typography>
        {sprint ? <StatusChip label={t.by(`prj.sprint.${sprint.state}`)} tone={sprint.state === 'active' ? 'primary' : 'neutral'} /> : null}
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{`${t.plural('prj.backlog.issues', issues.length)} · ${t('prj.backlog.points', { points })}`}</Typography>
        <Box sx={{ flex: 1 }} />
        {extra}
      </Box>
      {issues.length === 0 ? <Typography sx={{ p: 2, fontSize: 14, color: 'text.secondary' }}>{t('prj.backlog.emptySection')}</Typography> : issues.map((issue) => <Row key={issue.id} issue={issue} selected={selected === issue.key} drag={drag} />)}
      {canEdit ? <Box sx={{ p: 1 }}><Button variant="text" icon={PlusIcon} onClick={() => openCreate({ project: project.id, sprint: sprint?.id ?? null })}>{t('prj.issue.create')}</Button></Box> : null}
    </Box>
  )
}

export function Backlog({ backlog, selected }: { backlog: BacklogView; selected: string | null }) {
  const { t, canEdit, project } = useScope()
  const drag = useCardDrag<IssueRowView>()
  const [dialog, setDialog] = useState<Dialog>(null)
  const open = backlog.sprints.filter((sprint) => sprint.state !== 'closed')
  const active = open.some((sprint) => sprint.state === 'active')
  const ofSprint = (id: number | null) => backlog.issues.filter((issue) => issue.sprintId === id)
  useCursor(backlog.issues.map((issue) => issue.key), selected)
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, maxWidth: 1100 }}>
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
                <Button variant="tonal" onClick={() => setDialog({ kind: 'complete', sprint })}>{t('prj.sprint.complete')}</Button>
              ) : (
                <Button variant="tonal" disabled={active} onClick={() => setDialog({ kind: 'start', sprint })}>{t('prj.sprint.start')}</Button>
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
        extra={canEdit ? <Button variant="tonal" icon={PlusIcon} onClick={() => void act(() => projectsApi.createSprint(project.id, {}))}>{t('prj.sprint.create')}</Button> : null}
      />
      {dialog ? <SprintDialog kind={dialog.kind} sprint={dialog.sprint} others={open.filter((sprint) => sprint.id !== dialog.sprint.id)} onClose={() => setDialog(null)} /> : null}
    </Box>
  )
}
