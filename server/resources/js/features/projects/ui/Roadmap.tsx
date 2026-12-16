import { useState, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueRowView } from '@/types/api'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { useNowSeconds } from '@/ui/hooks/useNowSeconds'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { useScope } from '../state/context'
import { openCreate } from '../state/create'
import { IssueKey } from './Glyphs'
import { ClockIcon, PlusIcon } from 'lucide-react'

const DAY_MS = 86_400_000
const DAY_PX = 6
const LABEL = 260

const day = (iso: string) => Math.floor(new Date(`${iso}T00:00:00Z`).getTime() / DAY_MS)
const iso = (days: number) => new Date(days * DAY_MS).toISOString().slice(0, 10)

type Drag = { id: number; mode: 'move' | 'start' | 'end'; from: number; shift: number }

function Bar({ epic, origin, drag, onDown, onMove, onUp }: { epic: IssueRowView; origin: number; drag: Drag | null; onDown: (mode: Drag['mode'], event: PointerEvent) => void; onMove: (event: PointerEvent) => void; onUp: () => void }) {
  const { open, lookup, canEdit } = useScope()
  const shift = drag?.id === epic.id ? drag.shift : 0
  const mode = drag?.id === epic.id ? drag.mode : 'move'
  const start = day(epic.startDate ?? epic.dueDate ?? '1970-01-01') + (mode !== 'end' ? shift : 0)
  const end = day(epic.dueDate ?? epic.startDate ?? '1970-01-01') + (mode !== 'start' ? shift : 0)
  const color = lookup.type(epic.typeId)?.color ?? '#9334e6'
  const handle = { position: 'absolute', top: 0, bottom: 0, width: 8, cursor: 'ew-resize' } as const
  return (
    <Box
      onPointerMove={onMove}
      onPointerUp={onUp}
      sx={{ position: 'absolute', left: (start - origin) * DAY_PX, width: Math.max(1, end - start + 1) * DAY_PX, top: 8, height: 24, borderRadius: 1, bgcolor: color, opacity: epic.resolved ? 0.5 : 1, cursor: canEdit ? 'grab' : 'pointer', touchAction: 'none', color: '#fff', px: 1, display: 'flex', alignItems: 'center', overflow: 'hidden' }}
      onPointerDown={(event) => { if (canEdit) onDown('move', event) }}
      onDoubleClick={() => open(epic.key)}
    >
      {canEdit ? <Box sx={{ ...handle, left: 0 }} onPointerDown={(event) => { event.stopPropagation(); onDown('start', event) }} /> : null}
      <Typography noWrap sx={{ fontSize: 12, pointerEvents: 'none' }}>{epic.summary}</Typography>
      {canEdit ? <Box sx={{ ...handle, right: 0 }} onPointerDown={(event) => { event.stopPropagation(); onDown('end', event) }} /> : null}
    </Box>
  )
}

export function Roadmap({ epics }: { epics: IssueRowView[] }) {
  const { t, canEdit, project, open } = useScope()
  const [drag, setDrag] = useState<Drag | null>(null)
  const today = Math.floor(useNowSeconds() / 86_400)
  const dated = epics.filter((epic) => epic.startDate || epic.dueDate)
  const first = Math.min(today - 14, ...dated.map((epic) => day(epic.startDate ?? epic.dueDate ?? iso(today))))
  const last = Math.max(today + 90, ...dated.map((epic) => day(epic.dueDate ?? epic.startDate ?? iso(today))))
  const origin = first - 7
  const span = last - origin + 14
  const months = Array.from({ length: Math.ceil(span / 30) + 1 }, (_unused, index) => {
    const date = new Date((origin + index * 30) * DAY_MS)
    return { left: index * 30 * DAY_PX, text: new Intl.DateTimeFormat(t.locale, { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(date) }
  })
  const onDown = (epic: IssueRowView) => (mode: Drag['mode'], event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ id: epic.id, mode, from: event.clientX, shift: 0 })
  }
  const onMove = (event: PointerEvent) => {
    if (drag) setDrag({ ...drag, shift: Math.round((event.clientX - drag.from) / DAY_PX) })
  }
  const onUp = () => {
    const current = drag
    setDrag(null)
    const epic = epics.find((entry) => entry.id === current?.id)
    if (!current || !epic || current.shift === 0) return
    const start = day(epic.startDate ?? epic.dueDate ?? iso(today))
    const end = day(epic.dueDate ?? epic.startDate ?? iso(today))
    const next = { start: current.mode === 'end' ? start : start + current.shift, end: current.mode === 'start' ? end : end + current.shift }
    if (next.end < next.start) return
    void act(() => projectsApi.patch(epic.id, { startDate: iso(next.start), dueDate: iso(next.end) }), 'epics')
  }
  if (epics.length === 0) return <Box sx={{ p: 3 }}><EmptyState icon={ClockIcon} title={t('prj.roadmap.empty')} body={t('prj.roadmap.emptyBody')} action={canEdit ? <Button variant="filled" icon={PlusIcon} onClick={() => openCreate({ project: project.id })}>{t('prj.issue.create')}</Button> : undefined} /></Box>
  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflowX: 'auto', bgcolor: 'background.paper' }}>
        <Box sx={{ minWidth: LABEL + span * DAY_PX, position: 'relative' }}>
          <Box sx={{ display: 'flex', height: 36, borderBottom: 1, borderColor: 'divider' }}>
            <Box sx={{ width: LABEL, flex: 'none' }} />
            <Box sx={{ position: 'relative', flex: 1 }}>
              {months.map((month) => <Typography key={month.left} sx={{ position: 'absolute', left: month.left, top: 8, fontSize: 12, color: 'text.secondary', pl: 0.5, borderLeft: 1, borderColor: 'divider' }}>{month.text}</Typography>)}
            </Box>
          </Box>
          {epics.map((epic) => (
            <Box key={epic.id} sx={{ display: 'flex', height: 40, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="button" onClick={() => open(epic.key)} sx={{ all: 'unset', cursor: 'pointer', width: LABEL, flex: 'none', px: 2, display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, boxSizing: 'border-box', position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 1 }}>
                <IssueKey value={epic.key} resolved={epic.resolved} />
                <Typography noWrap sx={{ fontSize: 14 }}>{epic.summary}</Typography>
              </Box>
              <Box sx={{ position: 'relative', flex: 1 }}>
                {epic.startDate || epic.dueDate ? (
                  <Bar epic={epic} origin={origin} drag={drag} onDown={onDown(epic)} onMove={onMove} onUp={onUp} />
                ) : canEdit ? (
                  <Button variant="text" onClick={() => void act(() => projectsApi.patch(epic.id, { startDate: iso(today), dueDate: iso(today + 14) }), 'epics')}>{t('prj.roadmap.schedule')}</Button>
                ) : null}
              </Box>
            </Box>
          ))}
          <Box sx={{ position: 'absolute', left: LABEL + (today - origin) * DAY_PX, top: 0, bottom: 0, width: 2, bgcolor: 'error.main', opacity: 0.6, pointerEvents: 'none' }} />
        </Box>
      </Box>
    </Box>
  )
}
