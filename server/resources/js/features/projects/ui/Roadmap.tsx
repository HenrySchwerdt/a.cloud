import { useState, type PointerEvent } from 'react'
import type { IssueRowView } from '@/types/api'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { RowButton } from '@/ui/kit'
import { useNowSeconds } from '@/ui/hooks/useNowSeconds'
import { cn } from '@/ui/shadcn/utils'
import { SIGNAL_BG } from '@/ui/theme/signal'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { typeSignal } from '../model/meta'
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
  return (
    <div
      onPointerMove={onMove}
      onPointerUp={onUp}
      style={{ left: (start - origin) * DAY_PX, width: Math.max(1, end - start + 1) * DAY_PX }}
      className={cn('absolute top-2 flex h-6 touch-none items-center overflow-hidden rounded-sm px-2 text-xs text-white', SIGNAL_BG[typeSignal(lookup.type(epic.typeId))], epic.resolved && 'opacity-50', canEdit ? 'cursor-grab' : 'cursor-pointer')}
      onPointerDown={(event) => { if (canEdit) onDown('move', event) }}
      onDoubleClick={() => open(epic.key)}
    >
      {canEdit ? <span className="absolute inset-y-0 left-0 w-2 cursor-ew-resize" onPointerDown={(event) => { event.stopPropagation(); onDown('start', event) }} /> : null}
      <span className="pointer-events-none truncate">{epic.summary}</span>
      {canEdit ? <span className="absolute inset-y-0 right-0 w-2 cursor-ew-resize" onPointerDown={(event) => { event.stopPropagation(); onDown('end', event) }} /> : null}
    </div>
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
  if (epics.length === 0) return <div className="px-6 py-4"><EmptyState icon={ClockIcon} title={t('prj.roadmap.empty')} body={t('prj.roadmap.emptyBody')} action={canEdit ? <Button variant="filled" icon={PlusIcon} onClick={() => openCreate({ project: project.id })}>{t('prj.issue.create')}</Button> : undefined} /></div>
  return (
    <div className="px-6 py-4">
      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <div className="relative" style={{ minWidth: LABEL + span * DAY_PX }}>
          <div className="flex h-row border-b border-border">
            <div className="shrink-0" style={{ width: LABEL }} />
            <div className="relative flex-1">
              {months.map((month) => <span key={month.left} style={{ left: month.left }} className="absolute top-2 border-l border-border pl-1 text-xs text-muted-foreground">{month.text}</span>)}
            </div>
          </div>
          {epics.map((epic) => (
            <div key={epic.id} className="flex h-10 border-b border-border last:border-b-0">
              <RowButton onClick={() => open(epic.key)} style={{ width: LABEL }} className="sticky left-0 z-1 h-full w-auto shrink-0 rounded-none bg-card px-3 hover:bg-sidebar">
                <IssueKey value={epic.key} resolved={epic.resolved} />
                <span className="truncate">{epic.summary}</span>
              </RowButton>
              <div className="relative flex-1">
                {epic.startDate || epic.dueDate ? (
                  <Bar epic={epic} origin={origin} drag={drag} onDown={onDown(epic)} onMove={onMove} onUp={onUp} />
                ) : canEdit ? (
                  <Button variant="quiet" compact onClick={() => void act(() => projectsApi.patch(epic.id, { startDate: iso(today), dueDate: iso(today + 14) }), 'epics')}>{t('prj.roadmap.schedule')}</Button>
                ) : null}
              </div>
            </div>
          ))}
          <div style={{ left: LABEL + (today - origin) * DAY_PX }} className="pointer-events-none absolute inset-y-0 w-0.5 bg-signal-red opacity-60" />
        </div>
      </div>
    </div>
  )
}
