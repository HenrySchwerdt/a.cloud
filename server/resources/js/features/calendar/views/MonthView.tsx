import { useRef, useSyncExternalStore, type KeyboardEvent } from 'react'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { SIGNAL_BG } from '@/ui/theme/signal'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useEnv } from '../state/env'
import type { Cell, Emit, MachineState } from '../interaction/machine'
import type { Occurrence } from '../engine/occurrence'
import { dayNumberOf, isoWeekNumber, isoWeekday, zoneTable, ymdOfDay } from '../engine/time'
import { layoutMonthWeek } from '../layout/month'
import { DEFAULT_COLOR, signalFor } from '../ui/palette'
import { chipClass, SignalBar } from './chip'
import { clamp } from './geometry'
import { useGridInteraction, intervalOf } from './gridInteraction'

type Props = {
  weekStarts: readonly number[]
  anchorMonth: number
  occurrences: readonly Occurrence[]
  colors: ReadonlyMap<string, string>
  editableCalendars: ReadonlySet<string>
  selectedId: string | null
  compact: boolean
  weekStart: number
  onEmit: (emit: Emit, at: { x: number; y: number }) => void
  onGotoDay: (day: number) => void
  onEventKey: (occurrence: Occurrence, event: KeyboardEvent<HTMLElement>) => void
  register: (id: string, element: HTMLElement | null) => void
}

const HEADER_PX = 30
const LINE_PX = 20

export function MonthView(props: Props) {
  const { fmt, t, displayZone: zone, now } = useEnv()
  const rootRef = useRef<HTMLDivElement>(null)
  const weeksRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(weeksRef)
  const rowHeight = props.weekStarts.length > 0 ? size.height / props.weekStarts.length : 100
  const capacity = props.compact ? 3 : Math.max(1, Math.floor((rowHeight - HEADER_PX) / LINE_PX))
  const first = props.weekStarts[0] ?? 0
  const occurrenceMap = new Map(props.occurrences.map((occurrence) => [occurrence.id, occurrence]))
  const today = dayNumberOf(zoneTable(zone).instantToLocal(now))
  const month = ymdOfDay(props.anchorMonth).month
  const itemTop = props.compact ? 24 : HEADER_PX
  const lineHeight = props.compact ? 10 : LINE_PX
  const interaction = useGridInteraction({
    days: [],
    zone,
    hourHeight: 48,
    occurrences: occurrenceMap,
    canEdit: (occurrence) => props.editableCalendars.has(occurrence.calendarId),
    rootRef,
    scrollRef: null,
    topInset: () => 0,
    cellAt: (clientX, clientY, state: MachineState): Cell => {
      const area = weeksRef.current?.getBoundingClientRect()
      if (!area || props.weekStarts.length === 0) return { minute: 0, allDay: true }
      const row = clamp(Math.floor((clientY - area.top) / (area.height / props.weekStarts.length)), 0, props.weekStarts.length - 1)
      const column = clamp(Math.floor(((clientX - area.left - (props.compact ? 0 : 36)) / (area.width - (props.compact ? 0 : 36))) * 7), 0, 6)
      const day = (props.weekStarts[row] ?? first) + column
      const allDay = state.kind === 'pressed' ? (state.target.kind === 'slot' ? true : state.target.kind === 'event' ? state.target.interval.allDay : true) : state.kind === 'moving' ? state.base.allDay : true
      return { minute: day * 1440, allDay }
    },
    onEmit: props.onEmit,
  })
  const ghost = useSyncExternalStore(interaction.store.subscribe, () => intervalOf(interaction.store.get()), () => null)

  const columns = { gridTemplateColumns: props.compact ? 'repeat(7, minmax(0, 1fr))' : '2.25rem repeat(7, minmax(0, 1fr))' }
  const cellColumns = { gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }
  return (
    <div
      ref={rootRef}
      className="flex h-full min-h-0 touch-pan-y flex-col bg-background select-none"
      role="grid"
      aria-label={fmt.monthYear(props.anchorMonth)}
      {...interaction.handlers}
      onKeyDown={(event) => {
        const id = event.target instanceof Element ? event.target.closest('[data-occ]')?.getAttribute('data-occ') : null
        const occurrence = id ? occurrenceMap.get(id) : undefined
        if (occurrence) props.onEventKey(occurrence, event)
      }}
    >
      <div className="grid flex-none border-b border-border py-1.5" style={columns} role="row">
        {props.compact ? null : <span />}
        {Array.from({ length: 7 }, (_, index) => first + index).map((day) => (
          <div key={day} role="columnheader" className="text-center text-xs font-medium tracking-wide text-subtle uppercase">
            {fmt.weekdayShort(day)}
          </div>
        ))}
      </div>
      <div ref={weeksRef} className="flex min-h-0 flex-1 flex-col">
        {props.weekStarts.map((weekFirst) => {
          const week = layoutMonthWeek(props.occurrences, weekFirst, capacity)
          return (
            <div key={weekFirst} className="grid min-h-0 flex-1 border-b border-border" style={{ gridTemplateColumns: props.compact ? '1fr' : '2.25rem 1fr' }} role="row">
              {props.compact ? null : <div className="pt-2 pr-1 text-right text-xs text-subtle">{isoWeekNumber(weekFirst + 3)}</div>}
              <div className="relative grid" style={cellColumns} data-zone="month">
                {Array.from({ length: 7 }, (_, column) => weekFirst + column).map((day, column) => {
                  const ymd = ymdOfDay(day)
                  const isToday = day === today
                  return (
                    <div
                      key={day}
                      role="gridcell"
                      aria-label={t('cal.gridCell', { day: fmt.dayLong(day), count: week.totals[column] ?? 0 })}
                      className={cn('border-l border-border pt-1 text-center', isoWeekday(day) >= 6 && 'bg-sidebar', ymd.month !== month && 'text-subtle')}
                    >
                      <RowButton
                        className={cn('inline-flex h-6 min-h-0! w-auto min-w-6 justify-center px-1.5 text-xs', ymd.month !== month && 'text-subtle', isToday && 'h-6 w-6 min-h-0! min-w-6 rounded-md bg-primary p-0 font-medium text-primary-foreground hover:bg-primary')}
                        onClick={() => props.onGotoDay(day)}
                        aria-label={fmt.dayLong(day)}
                      >
                        {ymd.day === 1 ? `${ymd.day}. ${fmt.monthShort(day)}` : ymd.day}
                      </RowButton>
                      {week.bars
                        .filter((bar) => bar.fromColumn === column)
                        .map((bar) => {
                          const o = bar.occurrence
                          const signal = signalFor(o.color ?? props.colors.get(o.calendarId) ?? DEFAULT_COLOR)
                          return (
                            <div
                              key={`${o.id}@${bar.fromColumn}`}
                              ref={(element) => props.register(`${o.id}`, element)}
                              role="button"
                              tabIndex={-1}
                              data-occ={o.id}
                              className={cn(chipClass(o, props.selectedId === o.id), 'h-4.5 truncate text-left text-xs leading-4.5 font-medium whitespace-nowrap', props.compact ? 'h-1.5 pl-1.5' : 'pr-1.5 pl-2.5', bar.continuesBefore && 'rounded-l-none', bar.continuesAfter && 'rounded-r-none')}
                              style={{ top: itemTop + bar.lane * lineHeight, left: `calc(${(bar.fromColumn / 7) * 100}% + 2px)`, width: `calc(${((bar.toColumn - bar.fromColumn + 1) / 7) * 100}% - 4px)` }}
                              title={o.title}
                              aria-label={`${o.title}, ${fmt.dateTimeRange(o.startMs, o.endMs, o.allDay, o.startDay, o.endDay)}`}
                            >
                              <SignalBar signal={signal} />
                              {props.compact ? null : o.title}
                            </div>
                          )
                        })}
                      {week.lines
                        .filter((line) => line.column === column)
                        .map((line) => {
                          const o = line.occurrence
                          const signal = signalFor(o.color ?? props.colors.get(o.calendarId) ?? DEFAULT_COLOR)
                          return (
                            <div
                              key={`${o.id}@${line.column}`}
                              ref={(element) => props.register(o.id, element)}
                              role="button"
                              tabIndex={-1}
                              data-occ={o.id}
                              className={cn('absolute box-border flex h-4.5 cursor-pointer items-center gap-1.5 overflow-hidden rounded-sm px-1 text-xs leading-4.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60', o.myStatus === 'declined' && 'line-through opacity-60', props.selectedId === o.id && 'ring-2 ring-primary', props.compact && 'h-2 px-0')}
                              style={{ top: itemTop + line.lane * lineHeight, left: `calc(${(line.column / 7) * 100}% + 2px)`, width: `calc(${100 / 7}% - 4px)` }}
                              title={`${o.title}\n${fmt.time(o.startMs)}`}
                              aria-label={`${o.title}, ${fmt.time(o.startMs)}`}
                            >
                              <span className={cn('size-2 flex-none rounded-full', SIGNAL_BG[signal], props.compact && 'size-1.5')} />
                              {props.compact ? null : (
                                <>
                                  <span className="flex-none text-subtle">{fmt.time(o.startMs)}</span>
                                  <span className="truncate font-medium">{o.title}</span>
                                </>
                              )}
                            </div>
                          )
                        })}
                      {!props.compact && (week.more[column] ?? 0) > 0 ? (
                        <RowButton
                          className="absolute min-h-0 px-1.5 text-xs font-medium text-muted-foreground"
                          style={{ top: itemTop + (capacity - 1) * lineHeight, left: `calc(${(column / 7) * 100}% + 2px)`, width: `calc(${100 / 7}% - 4px)` }}
                          onClick={() => props.onGotoDay(weekFirst + column)}
                        >
                          {t('cal.moreCount', { n: week.more[column] ?? 0 })}
                        </RowButton>
                      ) : null}
                    </div>
                  )
                })}
                {ghost
                  ? Array.from({ length: 7 }, (_, column) => weekFirst + column).map((day, column) =>
                      day >= Math.floor(ghost.start / 1440) && day <= Math.floor((ghost.end - 1) / 1440) ? <div key={day} className="pointer-events-none absolute inset-y-0 z-3 bg-selected/50 ring-2 ring-primary ring-inset" style={{ left: `${(column / 7) * 100}%`, width: `${100 / 7}%` }} aria-hidden="true" /> : null,
                    )
                  : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
