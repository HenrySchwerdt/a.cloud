import { useRef, useState, type KeyboardEvent } from 'react'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useInitialScroll } from '@/ui/hooks/useInitialScroll'
import { useEnv } from '../state/env'
import type { Emit, Interval } from '../interaction/machine'
import type { Occurrence } from '../engine/occurrence'
import { isoWeekNumber, MS_DAY, MS_HOUR, zoneTable } from '../engine/time'
import { packBars } from '../layout/bars'
import { dayShape } from '../layout/day'
import { layoutDays } from '../layout/timegrid'
import { AllDayRow } from './AllDayRow'
import { DayColumns, type Lane } from './DayColumns'
import { AllDayGhosts, TimedGhosts } from './DragLayer'
import { useGridInteraction } from './gridInteraction'
import { clamp, gutterColumns, MINUTES_PER_DAY } from './geometry'

export type TimeGridProps = {
  days: readonly number[]
  occurrences: readonly Occurrence[]
  colors: ReadonlyMap<string, string>
  editableCalendars: ReadonlySet<string>
  hourHeight: number
  selectedId: string | null
  pending: Interval | null
  pendingTitle: string
  suggestion: Interval | null
  lanes: readonly Lane[]
  createColor: string
  secondZone: string | null
  workStart: number
  workEnd: number
  scrollKey: string
  onEmit: (emit: Emit, at: { x: number; y: number }) => void
  onGotoDay: (day: number) => void
  onEventKey: (occurrence: Occurrence, event: KeyboardEvent<HTMLElement>) => void
  register: (id: string, element: HTMLElement | null) => void
  showWeek: boolean
}

export function TimeGrid(props: TimeGridProps) {
  const { days, hourHeight } = props
  const env = useEnv()
  const { fmt, t, displayZone: zone } = env
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const daysRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const daysSize = useElementSize(daysRef)
  const anchorFor = (emit: Emit, at: { x: number; y: number }): { x: number; y: number; side?: 'left' | 'right' } => {
    const area = daysRef.current?.getBoundingClientRect()
    const start = emit.kind === 'create' ? emit.interval.start : emit.kind === 'click-slot' ? emit.cell.minute : null
    const allDay = emit.kind === 'create' ? emit.interval.allDay : emit.kind === 'click-slot' ? emit.cell.allDay : true
    if (!area || start === null || allDay || days.length === 0) return at
    const index = days.indexOf(Math.floor(start / 1440))
    if (index < 0) return at
    const width = area.width / days.length
    const top = area.top + (((start % 1440) / 60) * hourHeight)
    const y = Math.max(area.top, top - 20)
    return index >= days.length / 2 ? { x: area.left + index * width - 8, y, side: 'left' } : { x: area.left + (index + 1) * width + 8, y, side: 'right' }
  }
  const occurrenceMap = new Map(props.occurrences.map((occurrence) => [occurrence.id, occurrence]))
  const layouts = layoutDays(props.occurrences, zone, days, (20 / hourHeight) * 60)
  const bars = packBars(props.occurrences, days[0] ?? 0, (days[days.length - 1] ?? 0) + 1)
  const interaction = useGridInteraction({
    days,
    zone,
    hourHeight,
    occurrences: occurrenceMap,
    canEdit: (occurrence) => props.editableCalendars.has(occurrence.calendarId),
    rootRef,
    scrollRef,
    topInset: () => headRef.current?.getBoundingClientRect().bottom ?? 0,
    cellAt: (clientX, clientY) => {
      const area = daysRef.current?.getBoundingClientRect()
      const head = headRef.current?.getBoundingClientRect()
      if (!area || !head || days.length === 0) return { minute: 0, allDay: false }
      const index = clamp(Math.floor((clientX - area.left) / (area.width / days.length)), 0, days.length - 1)
      const allDay = clientY < head.bottom
      const minuteOfDay = clamp(((clientY - area.top) / hourHeight) * 60, 0, MINUTES_PER_DAY - 0.001)
      return { minute: (days[index] ?? 0) * MINUTES_PER_DAY + (allDay ? 0 : minuteOfDay), allDay }
    },
    onEmit: (emit, at) => props.onEmit(emit, anchorFor(emit, at)),
  })
  const nowHour = (zoneTable(zone).instantToLocal(env.now) % MS_DAY) / MS_HOUR
  const initialHour = days.includes(Math.floor(zoneTable(zone).instantToLocal(env.now) / MS_DAY)) ? Math.max(0, Math.min(7.5, nowHour - 3)) : 7.5
  useInitialScroll(scrollRef, hourHeight * initialHour, props.scrollKey)
  const sorted = [...props.occurrences].filter((o) => o.startDay < (days[days.length - 1] ?? 0) + 1).sort((a, b) => a.startMs - b.startMs)
  const tabbableId = props.selectedId && occurrenceMap.has(props.selectedId) ? props.selectedId : (sorted[0]?.id ?? null)
  const todayDay = Math.floor(zoneTable(zone).instantToLocal(env.now) / MS_DAY)
  const todayIndex = days.indexOf(todayDay)
  const nowMinute = (zoneTable(zone).instantToLocal(env.now) - todayDay * MS_DAY) / 60_000
  const firstDay = days[0] ?? 0
  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }
  const secondBase = zoneTable(zone).localToInstant(firstDay * MS_DAY)

  return (
    <div
      ref={rootRef}
      className="relative flex h-full min-h-0 flex-col bg-background outline-none select-none touch-pan-y"
      role="grid"
      aria-label={t('cal.grid', { range: fmt.rangeTitle(firstDay, days[days.length - 1] ?? firstDay) })}
      aria-colcount={days.length}
      aria-rowcount={3}
      {...interaction.handlers}
      onKeyDown={(event) => {
        const id = event.target instanceof Element ? event.target.closest('[data-occ]')?.getAttribute('data-occ') : null
        const occurrence = id ? occurrenceMap.get(id) : undefined
        if (occurrence) props.onEventKey(occurrence, event)
      }}
    >
      <div ref={scrollRef} className="scroll-thin relative min-h-0 flex-1 overflow-x-hidden overflow-y-scroll overscroll-contain">
        <div ref={headRef} className="sticky top-0 z-6 bg-background" role="rowgroup">
          <div className="grid border-b border-border" style={gutterColumns(props.secondZone !== null)} role="row">
            <div className="flex items-end justify-center pb-2 text-xs text-subtle">{props.showWeek ? t('cal.week', { n: isoWeekNumber(firstDay) }) : null}</div>
            <div className="grid" style={columns}>
              {days.map((day) => {
                const shape = dayShape(zone, day)
                return (
                  <div key={day} role="columnheader" aria-label={fmt.dayLong(day)} className="flex min-w-0 flex-col items-center gap-0.5 py-1.5">
                    <span className={cn('text-xs font-medium tracking-wide text-subtle uppercase', day === todayDay && 'text-primary')}>{fmt.weekdayShort(day)}</span>
                    <RowButton
                      className={cn('size-8 min-h-0 w-8 justify-center rounded-md p-0 text-md', day === todayDay && 'bg-primary font-medium text-primary-foreground hover:bg-primary')}
                      onClick={() => props.onGotoDay(day)}
                      aria-label={fmt.dayLong(day)}
                    >
                      {fmt.dayNumber(day)}
                    </RowButton>
                    {shape.lengthMinutes !== 1440 ? <span className="rounded-sm bg-muted px-1.5 text-xs text-muted-foreground">{shape.lengthMinutes < 1440 ? t('cal.dstShort') : t('cal.dstLong')}</span> : null}
                  </div>
                )
              })}
            </div>
          </div>
          <AllDayRow
            second={props.secondZone !== null}
            days={days}
            bars={bars}
            colors={props.colors}
            selectedId={props.selectedId}
            expanded={expanded}
            onToggle={() => setExpanded(!expanded)}
            register={props.register}
            tabbableId={tabbableId}
            moreLabel={(n) => t('cal.moreCount', { n })}
            ghost={
              <AllDayGhosts
                days={days}
                store={interaction.store}
                occurrences={occurrenceMap}
                colors={props.colors}
                createColor={props.createColor}
                pending={props.pending}
                pendingTitle={props.pendingTitle}
                hourHeight={hourHeight}
              />
            }
          />
        </div>
        <div className="relative grid" role="row" style={{ ...gutterColumns(props.secondZone !== null), height: 24 * hourHeight }}>
          <div className="relative" aria-hidden="true">
            {Array.from({ length: 23 }, (_, index) => index + 1).map((hour) => (
              <span key={hour} className="absolute right-2 -translate-y-1/2 text-xs whitespace-nowrap text-subtle tabular-nums" style={{ top: hour * hourHeight }}>
                {fmt.hourLabel(hour)}
              </span>
            ))}
            {props.secondZone
              ? Array.from({ length: 23 }, (_, index) => index + 1).map((hour) => (
                  <span key={hour} className="absolute left-1 -translate-y-1/2 text-xs whitespace-nowrap text-subtle tabular-nums" style={{ top: hour * hourHeight }}>
                    {fmt.hourLabelIn(secondBase + hour * MS_HOUR, props.secondZone ?? zone)}
                  </span>
                ))
              : null}
          </div>
          <div ref={daysRef} className="relative">
            {Array.from({ length: 23 }, (_, index) => index + 1).map((hour) => (
              <div key={hour} className="pointer-events-none absolute inset-x-0 border-t border-border" style={{ top: hour * hourHeight }} />
            ))}
            <DayColumns
              days={days}
              layouts={layouts}
              hourHeight={hourHeight}
              dayWidth={daysSize.width / Math.max(1, days.length)}
              zone={zone}
              colors={props.colors}
              editableCalendars={props.editableCalendars}
              selectedId={props.selectedId}
              tabbableId={tabbableId}
              store={interaction.store}
              lanes={props.lanes}
              workStart={props.workStart}
              workEnd={props.workEnd}
              register={props.register}
              today={todayDay}
            />
            {todayIndex >= 0 ? (
              <div
                className="pointer-events-none absolute z-4 h-0 border-t-2 border-destructive before:absolute before:-top-1.5 before:-left-1.5 before:size-2.5 before:rounded-full before:bg-destructive"
                style={{ top: (nowMinute / 60) * hourHeight, left: `${(todayIndex / days.length) * 100}%`, width: `${100 / days.length}%` }}
                aria-hidden="true"
              />
            ) : null}
            <TimedGhosts
              days={days}
              store={interaction.store}
              occurrences={occurrenceMap}
              colors={props.colors}
              createColor={props.createColor}
              pending={props.pending}
              pendingTitle={props.pendingTitle}
              suggestion={props.suggestion}
              hourHeight={hourHeight}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

