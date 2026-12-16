import { useSyncExternalStore } from 'react'
import { cn } from '@/ui/shadcn/utils'
import type { Signal } from '@/ui/theme/signal'
import { useEnv } from '../state/env'
import type { Occurrence } from '../engine/occurrence'
import { intervalOf } from './gridInteraction'
import type { Interval, MachineState } from '../interaction/machine'
import type { MachineStore } from '../interaction/store'
import { DEFAULT_COLOR, signalFor } from '../ui/palette'
import { allDaySpan, minuteLabel, previewSegments } from './geometry'
import { LANE_HEIGHT } from './AllDayRow'
import { SignalBar } from './chip'

type Common = {
  days: readonly number[]
  store: MachineStore
  occurrences: ReadonlyMap<string, Occurrence>
  colors: ReadonlyMap<string, string>
  createColor: string
  pending: Interval | null
  pendingTitle: string
  hourHeight: number
}

const ghostClass = 'pointer-events-none absolute z-5 box-border overflow-hidden rounded-sm border border-primary bg-background pr-1.5 pl-2.5 pt-0.5 text-xs leading-4 shadow-md'

function titleOf(state: MachineState, occurrences: ReadonlyMap<string, Occurrence>, fallback: string): { title: string; hex: string | null; copy: boolean } {
  if (state.kind === 'creating') return { title: fallback, hex: null, copy: false }
  if (state.kind === 'moving' || state.kind === 'resizing') {
    const occurrence = occurrences.get(state.id)
    return { title: occurrence?.title || fallback, hex: occurrence?.color ?? occurrence?.calendarId ?? null, copy: state.kind === 'moving' && state.copy }
  }
  return { title: fallback, hex: null, copy: false }
}

function useGhost(common: Common): { interval: Interval | null; title: string; signal: Signal; copy: boolean } {
  const { t } = useEnv()
  const state = useSyncExternalStore(common.store.subscribe, common.store.get, common.store.get)
  const live = intervalOf(state)
  const info = titleOf(state, common.occurrences, t('cal.untitled'))
  const resolved = info.hex ? (info.hex.startsWith('#') ? info.hex : (common.colors.get(info.hex) ?? common.createColor)) : common.createColor
  return { interval: live ?? common.pending, title: live ? (info.title === t('cal.untitled') ? t('cal.noTitle') : info.title) : common.pendingTitle || t('cal.noTitle'), signal: signalFor(resolved || DEFAULT_COLOR), copy: info.copy }
}

export function TimedGhosts(common: Common & { suggestion: Interval | null }) {
  const { fmt } = useEnv()
  const ghost = useGhost(common)
  const count = common.days.length
  const hourHeight = common.hourHeight
  const style = (segment: { dayIndex: number; startMinute: number; endMinute: number }) => ({
    top: (segment.startMinute / 60) * hourHeight,
    height: Math.max(18, ((segment.endMinute - segment.startMinute) / 60) * hourHeight - 1),
    left: `${(segment.dayIndex / count) * 100}%`,
    width: `calc(${100 / count}% - 4px)`,
  })
  return (
    <>
      {ghost.interval && !ghost.interval.allDay
        ? previewSegments(ghost.interval, common.days).map((segment) => (
            <div key={segment.dayIndex} className={ghostClass} style={style(segment)} aria-hidden="true">
              <SignalBar signal={ghost.signal} />
              <span className="block truncate font-medium">
                {ghost.title}
                {ghost.copy ? ' +' : ''}
              </span>
              <span className="block truncate text-muted-foreground">{`${fmt.timeIn(minuteLabel(segment.startMinute), 'UTC')} – ${fmt.timeIn(minuteLabel(segment.endMinute), 'UTC')}`}</span>
            </div>
          ))
        : null}
      {common.suggestion
        ? previewSegments(common.suggestion, common.days).map((segment) => (
            <div key={`s${segment.dayIndex}`} className="pointer-events-none absolute z-4 box-border rounded-sm border border-dashed border-primary bg-selected px-1.5 py-0.5 text-xs font-medium text-selected-foreground" style={style(segment)} aria-hidden="true">
              {fmt.timeIn(minuteLabel(segment.startMinute), 'UTC')}
            </div>
          ))
        : null}
    </>
  )
}

export function AllDayGhosts(common: Common) {
  const ghost = useGhost(common)
  if (!ghost.interval?.allDay) return null
  const span = allDaySpan(ghost.interval, common.days)
  if (!span) return null
  const count = common.days.length
  return (
    <div className={cn(ghostClass, 'pt-0 leading-5')} style={{ top: 4, left: `calc(${(span.from / count) * 100}% + 2px)`, width: `calc(${((span.to - span.from + 1) / count) * 100}% - 4px)`, height: LANE_HEIGHT - 2 }} aria-hidden="true">
      <SignalBar signal={ghost.signal} />
      <span className="block truncate font-medium">{ghost.title}</span>
    </div>
  )
}
