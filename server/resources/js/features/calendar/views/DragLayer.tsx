import { useSyncExternalStore } from 'react'
import { useEnv } from '../state/env'
import type { Occurrence } from '../engine/occurrence'
import { intervalOf } from './gridInteraction'
import type { Interval, MachineState } from '../interaction/machine'
import type { MachineStore } from '../interaction/store'
import { swatchFor } from '../ui/palette'
import type { CssVars } from './css-vars'
import { allDaySpan, minuteLabel, previewSegments } from './geometry'
import { LANE_HEIGHT } from './AllDayRow'
import blocks from './blocks.module.css'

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

function titleOf(state: MachineState, occurrences: ReadonlyMap<string, Occurrence>, fallback: string): { title: string; hex: string | null; copy: boolean } {
  if (state.kind === 'creating') return { title: fallback, hex: null, copy: false }
  if (state.kind === 'moving' || state.kind === 'resizing') {
    const occurrence = occurrences.get(state.id)
    return { title: occurrence?.title || fallback, hex: occurrence?.color ?? occurrence?.calendarId ?? null, copy: state.kind === 'moving' && state.copy }
  }
  return { title: fallback, hex: null, copy: false }
}

function useGhost(common: Common): { interval: Interval | null; title: string; swatch: ReturnType<typeof swatchFor>; copy: boolean } {
  const { t } = useEnv()
  const state = useSyncExternalStore(common.store.subscribe, common.store.get, common.store.get)
  const live = intervalOf(state)
  const info = titleOf(state, common.occurrences, t('cal.untitled'))
  const resolved = info.hex ? (info.hex.startsWith('#') ? info.hex : (common.colors.get(info.hex) ?? common.createColor)) : common.createColor
  return { interval: live ?? common.pending, title: live ? (info.title === t('cal.untitled') ? t('cal.noTitle') : info.title) : common.pendingTitle || t('cal.noTitle'), swatch: swatchFor(resolved), copy: info.copy }
}

export function TimedGhosts(common: Common & { suggestion: Interval | null }) {
  const { fmt } = useEnv()
  const ghost = useGhost(common)
  const count = common.days.length
  const hourHeight = common.hourHeight
  const style = (segment: { dayIndex: number; startMinute: number; endMinute: number }, hourHeight: number): CssVars => ({
    top: (segment.startMinute / 60) * hourHeight,
    height: Math.max(18, ((segment.endMinute - segment.startMinute) / 60) * hourHeight - 1),
    left: `calc(${(segment.dayIndex / count) * 100}% + var(--lane-pad, 0px))`,
    width: `calc(${100 / count}% - 4px)`,
  })
  return (
    <>
          {ghost.interval && !ghost.interval.allDay
            ? previewSegments(ghost.interval, common.days).map((segment) => {
                const vars: CssVars = { ...style(segment, hourHeight), '--ev-fill': ghost.swatch.fill, '--ev-text': ghost.swatch.text }
                const span = `${fmt.timeIn(minuteLabel(segment.startMinute), 'UTC')} – ${fmt.timeIn(minuteLabel(segment.endMinute), 'UTC')}`
                return (
                  <div key={segment.dayIndex} className={`${blocks.ghost} ${ghost.copy ? blocks.ghostCopy : ''}`} style={vars} aria-hidden="true">
                    <span className={blocks.evTitle}>{ghost.title}</span>
                    <span className={blocks.evMeta}>{span}</span>
                  </div>
                )
              })
            : null}
          {common.suggestion
            ? previewSegments(common.suggestion, common.days).map((segment) => (
                <div key={`s${segment.dayIndex}`} className={blocks.suggest} style={style(segment, hourHeight)} aria-hidden="true">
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
  const style: CssVars = {
    top: 4,
    left: `calc(${(span.from / count) * 100}% + 2px)`,
    width: `calc(${((span.to - span.from + 1) / count) * 100}% - 4px)`,
    '--ev-fill': ghost.swatch.fill,
    '--ev-text': ghost.swatch.text,
    height: LANE_HEIGHT - 2,
  }
  return (
    <div className={blocks.ghost} style={style} aria-hidden="true">
      <span className={blocks.evTitle}>{ghost.title}</span>
    </div>
  )
}
