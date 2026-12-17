import { memo } from 'react'
import { useEnv } from '../state/env'
import { workingIntervals } from '../engine/availability'
import type { BusyInterval, Person } from '../engine/model'
import { isoWeekday, zoneTable } from '../engine/time'
import { dayShape, wallMinute } from '../layout/day'
import type { DayLayout } from '../layout/timegrid'
import type { MachineStore } from '../interaction/store'
import { SIGNAL_BG, type Signal } from '@/ui/theme/signal'
import { cn } from '@/ui/shadcn/utils'
import { DEFAULT_COLOR, signalFor } from '../ui/palette'
import { EventBlock } from './EventBlock'
import { LANE_PX } from './geometry'

export type Lane = { id: string; name: string; signal: Signal; person: Person; busy: readonly BusyInterval[] }

type Props = {
  days: readonly number[]
  layouts: readonly DayLayout[]
  hourHeight: number
  dayWidth: number
  zone: string
  colors: ReadonlyMap<string, string>
  editableCalendars: ReadonlySet<string>
  selectedId: string | null
  tabbableId: string | null
  store: MachineStore
  lanes: readonly Lane[]
  workStart: number
  workEnd: number
  register: (id: string, element: HTMLElement | null) => void
  today: number
}

type LaneSegments = { work: Array<[number, number]>; busy: Array<{ from: number; to: number; tentative: boolean }> }

function laneSegments(lane: Lane, zone: string, day: number): LaneSegments {
  const shape = dayShape(zone, day)
  const table = zoneTable(zone)
  const toMinute = (ms: number) => wallMinute(table, day, ms)
  const work = workingIntervals(lane.person, shape.startMs, shape.endMs).map(([from, to]): [number, number] => [toMinute(from), toMinute(to)])
  const busy = lane.busy
    .filter((item) => item.start < shape.endMs && item.end > shape.startMs)
    .map((item) => ({ from: toMinute(Math.max(item.start, shape.startMs)), to: toMinute(Math.min(item.end, shape.endMs)), tentative: item.status === 'tentative' }))
  return { work, busy }
}

export const DayColumns = memo(function DayColumns(props: Props) {
  const { fmt, t, prefs } = useEnv()
  const { days, layouts, hourHeight, zone } = props
  const count = days.length
  const lanePad = props.lanes.length > 0 ? props.lanes.length * LANE_PX + 2 : 0
  const px = (minutes: number) => (minutes / 60) * hourHeight
  return (
    <>
      {layouts.map((layout, index) => {
        const day = layout.day
        const weekday = isoWeekday(day)
        const weekend = !prefs.workDays.includes(weekday)
        const shape = dayShape(zone, day)
        const cellStyle = { left: `${(index / count) * 100}%`, width: `${100 / count}%` }
        return (
          <div
            key={day}
            role="gridcell"
            className={cn('absolute inset-y-0 border-l border-border outline-none', weekend && 'bg-sidebar')}
            style={cellStyle}
            data-day={day}
            aria-label={t('cal.gridCell', { day: fmt.dayLong(day), count: layout.blocks.length })}
          >
            {weekend ? null : (
              <>
                <div className="pointer-events-none absolute inset-x-0 bg-sidebar" style={{ top: 0, height: px(props.workStart) }} />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-sidebar" style={{ top: px(props.workEnd) }} />
              </>
            )}
            {shape.irregular ? (
              <div
                className={cn('pointer-events-none absolute inset-x-0 border-y border-dashed border-input', shape.irregular.kind === 'fold' ? 'bg-selected' : 'bg-accent')}
                style={{ top: px(shape.irregular.fromMinute), height: px(shape.irregular.toMinute - shape.irregular.fromMinute) }}
                title={shape.irregular.kind === 'gap' ? t('cal.gap') : t('cal.fold')}
              />
            ) : null}
            {props.lanes.length > 0 ? (
              <div className="pointer-events-none absolute inset-y-0 left-0" style={{ width: lanePad }}>
                {props.lanes.map((lane, laneIndex) => {
                  const segments = laneSegments(lane, zone, day)
                  return (
                    <div key={lane.id} className="absolute inset-y-0 w-1 overflow-hidden rounded-sm bg-accent" style={{ left: laneIndex * LANE_PX + 1 }} title={lane.name}>
                      {segments.work.map(([from, to], workIndex) => (
                        <div key={workIndex} className="absolute inset-x-0 bg-background" style={{ top: px(from), height: px(to - from) }} />
                      ))}
                      {segments.busy.map((item, busyIndex) => (
                        <div key={busyIndex} className={cn('absolute inset-x-0', SIGNAL_BG[lane.signal], item.tentative && 'opacity-50')} style={{ top: px(item.from), height: Math.max(2, px(item.to - item.from)) }} />
                      ))}
                    </div>
                  )
                })}
              </div>
            ) : null}
            <div className="absolute inset-y-0 right-0" style={{ left: lanePad }} data-zone="timed">
              {layout.blocks.map((block) => (
                <EventBlock
                  key={`${block.occurrence.id}@${block.day}`}
                  block={block}
                  hourHeight={hourHeight}
                  columnPx={(props.dayWidth - lanePad) * (block.span / block.columns)}
                  signal={signalFor(block.occurrence.color ?? props.colors.get(block.occurrence.calendarId) ?? DEFAULT_COLOR)}
                  tabbable={props.tabbableId === block.occurrence.id && !block.continuesBefore}
                  selected={props.selectedId === block.occurrence.id}
                  editable={props.editableCalendars.has(block.occurrence.calendarId)}
                  store={props.store}
                  register={props.register}
                />
              ))}
            </div>
          </div>
        )
      })}
    </>
  )
})
