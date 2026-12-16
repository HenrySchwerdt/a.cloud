import { useRef, useSyncExternalStore, type KeyboardEvent } from 'react'
import ButtonBase from '@mui/material/ButtonBase'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useEnv } from '../state/env'
import type { Cell, Emit, MachineState } from '../interaction/machine'
import type { Occurrence } from '../engine/occurrence'
import { dayNumberOf, isoWeekNumber, isoWeekday, zoneTable, ymdOfDay } from '../engine/time'
import { layoutMonthWeek } from '../layout/month'
import { swatchFor } from '../ui/palette'
import type { CssVars } from './css-vars'
import { clamp } from './geometry'
import { useGridInteraction, intervalOf } from './gridInteraction'
import styles from './month.module.css'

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

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${props.compact ? styles.compact : ''}`}
      role="grid"
      aria-label={fmt.monthYear(props.anchorMonth)}
      {...interaction.handlers}
      onKeyDown={(event) => {
        const id = event.target instanceof Element ? event.target.closest('[data-occ]')?.getAttribute('data-occ') : null
        const occurrence = id ? occurrenceMap.get(id) : undefined
        if (occurrence) props.onEventKey(occurrence, event)
      }}
    >
      <div className={styles.head} role="row">
        <span />
        {Array.from({ length: 7 }, (_, index) => first + index).map((day) => (
          <div key={day} role="columnheader" className={styles.headName}>
            {fmt.weekdayShort(day)}
          </div>
        ))}
      </div>
      <div ref={weeksRef} className={styles.weeks}>
        {props.weekStarts.map((weekFirst) => {
          const week = layoutMonthWeek(props.occurrences, weekFirst, capacity)
          return (
            <div key={weekFirst} className={styles.week} role="row">
              <div className={styles.weekNum}>{isoWeekNumber(weekFirst + 3)}</div>
              <div className={styles.cells} data-zone="month">
                {Array.from({ length: 7 }, (_, column) => weekFirst + column).map((day, column) => {
                  const ymd = ymdOfDay(day)
                  return (
                    <div
                      key={day}
                      role="gridcell"
                      aria-label={t('cal.gridCell', { day: fmt.dayLong(day), count: week.totals[column] ?? 0 })}
                      className={`${styles.cell} ${isoWeekday(day) >= 6 ? styles.weekend : ''} ${ymd.month !== month ? styles.otherMonth : ''}`}
                    >
                      <ButtonBase className={`${styles.dayLabel} ${day === today ? styles.todayLabel : ''}`} sx={{ borderRadius: '13px', ...(day === today ? { borderRadius: '50%', minWidth: 26, width: 26, p: 0, bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 500, '&:hover': { bgcolor: 'primary.main' } } : {}) }} onClick={() => props.onGotoDay(day)} aria-label={fmt.dayLong(day)}>
                        {ymd.day === 1 ? `${ymd.day}. ${fmt.monthShort(day)}` : ymd.day}
                      </ButtonBase>
                      {week.bars
                        .filter((bar) => bar.fromColumn === column)
                        .map((bar) => {
                          const o = bar.occurrence
                          const swatch = swatchFor(o.color ?? props.colors.get(o.calendarId) ?? '#039be5')
                          const style: CssVars = {
                            top: itemTop + bar.lane * lineHeight,
                            left: `calc(${(bar.fromColumn / 7) * 100}% + 2px)`,
                            width: `calc(${((bar.toColumn - bar.fromColumn + 1) / 7) * 100}% - 4px)`,
                            '--ev-fill': swatch.fill,
                            '--ev-text': swatch.text,
                          }
                          return (
                            <div
                              key={`${o.id}@${bar.fromColumn}`}
                              ref={(element) => props.register(`${o.id}`, element)}
                              role="button"
                              tabIndex={-1}
                              data-occ={o.id}
                              className={`${styles.bar} ${bar.continuesBefore ? styles.barCutStart : ''} ${bar.continuesAfter ? styles.barCutEnd : ''} ${props.selectedId === o.id ? styles.selected : ''}`}
                              style={style}
                              title={o.title}
                              aria-label={`${o.title}, ${fmt.dateTimeRange(o.startMs, o.endMs, o.allDay, o.startDay, o.endDay)}`}
                            >
                              {o.title}
                            </div>
                          )
                        })}
                      {week.lines
                        .filter((line) => line.column === column)
                        .map((line) => {
                          const o = line.occurrence
                          const swatch = swatchFor(o.color ?? props.colors.get(o.calendarId) ?? '#039be5')
                          const style: CssVars = { top: itemTop + line.lane * lineHeight, left: `calc(${(line.column / 7) * 100}% + 2px)`, width: `calc(${100 / 7}% - 4px)`, '--ev-fill': swatch.fill }
                          return (
                            <div
                              key={`${o.id}@${line.column}`}
                              ref={(element) => props.register(o.id, element)}
                              role="button"
                              tabIndex={-1}
                              data-occ={o.id}
                              className={`${styles.line} ${o.myStatus === 'declined' ? styles.declined : ''} ${props.selectedId === o.id ? styles.selected : ''}`}
                              style={style}
                              title={`${o.title}\n${fmt.time(o.startMs)}`}
                              aria-label={`${o.title}, ${fmt.time(o.startMs)}`}
                            >
                              <span className={styles.dot} />
                              <span className={styles.lineTime}>{fmt.time(o.startMs)}</span>
                              <span className={styles.lineTitle}>{o.title}</span>
                            </div>
                          )
                        })}
                      {!props.compact && (week.more[column] ?? 0) > 0 ? (
                        <ButtonBase
                          className={styles.more}
                          style={{ position: 'absolute', top: itemTop + (capacity - 1) * lineHeight, left: `calc(${(column / 7) * 100}% + 2px)`, width: `calc(${100 / 7}% - 4px)`, justifyContent: 'flex-start' }}
                          onClick={() => props.onGotoDay(weekFirst + column)}
                        >
                          {t('cal.moreCount', { n: week.more[column] ?? 0 })}
                        </ButtonBase>
                      ) : null}
                    </div>
                  )
                })}
                {ghost
                  ? Array.from({ length: 7 }, (_, column) => weekFirst + column).map((day, column) =>
                      day >= Math.floor(ghost.start / 1440) && day <= Math.floor((ghost.end - 1) / 1440) ? <div key={day} className={styles.target} style={{ left: `${(column / 7) * 100}%`, width: `${100 / 7}%` }} aria-hidden="true" /> : null,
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

