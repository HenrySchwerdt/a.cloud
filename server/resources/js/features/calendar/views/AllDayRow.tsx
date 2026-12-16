import { memo, type ReactNode } from 'react'
import ButtonBase from '@mui/material/ButtonBase'
import { useEnv } from '../state/env'
import type { BarSegment } from '../layout/bars'
import { swatchFor } from '../ui/palette'
import type { CssVars } from './css-vars'
import { visualClasses } from './EventBlock'
import blocks from './blocks.module.css'

export const LANE_HEIGHT = 22
const COLLAPSED_LANES = 3

type Props = {
  days: readonly number[]
  bars: readonly BarSegment[]
  colors: ReadonlyMap<string, string>
  selectedId: string | null
  expanded: boolean
  onToggle: () => void
  register: (id: string, element: HTMLElement | null) => void
  tabbableId: string | null
  moreLabel: (n: number) => string
  ghost: ReactNode
}

export const AllDayRow = memo(function AllDayRow({ days, bars, colors, selectedId, expanded, onToggle, register, tabbableId, moreLabel, ghost }: Props) {
  const { fmt, t } = useEnv()
  const laneCount = bars.reduce((max, bar) => Math.max(max, bar.lane + 1), 0)
  const limit = expanded ? laneCount : Math.min(laneCount, COLLAPSED_LANES)
  const rows = Math.max(1, limit + (laneCount > COLLAPSED_LANES ? 1 : 0))
  const first = days[0] ?? 0
  const rowStyle: CssVars = { height: rows * LANE_HEIGHT + 8, '--n': days.length }
  const count = days.length
  const hidden = days.map((day) => bars.filter((bar) => bar.lane >= limit && bar.startDay <= day && bar.endDay > day).length)
  return (
    <div className={blocks.alldayRow}>
      <div className={blocks.alldayLabel} />
      <div className={blocks.alldayCells} style={rowStyle} data-zone="allday" role="row">
        {days.map((day, index) => {
          const mine = bars.filter((bar) => bar.lane < limit && Math.max(bar.startDay, first) === day)
          return (
            <div key={day} role="gridcell" aria-label={`${fmt.dayLong(day)}, ${t('cal.allDay')}`} className={blocks.alldayCell}>
              {index === 0 ? ghost : null}
              {mine.map((bar) => {
                const occurrence = bar.occurrence
                const swatch = swatchFor(occurrence.color ?? colors.get(occurrence.calendarId) ?? '#039be5')
                const style: CssVars = {
                  top: 4 + bar.lane * LANE_HEIGHT,
                  left: `calc(${((bar.startDay - first) / count) * 100}% + 2px)`,
                  width: `calc(${((bar.endDay - bar.startDay) / count) * 100}% - 4px)`,
                  '--ev-fill': swatch.fill,
                  '--ev-text': swatch.text,
                }
                const className = [blocks.bar, visualClasses(occurrence), bar.continuesBefore ? blocks.barCutStart : '', bar.continuesAfter ? blocks.barCutEnd : '', selectedId === occurrence.id ? blocks.evSelected : ''].join(' ')
                return (
                  <div
                    key={occurrence.id}
                    ref={(element) => register(occurrence.id, element)}
                    role="button"
                    tabIndex={tabbableId === occurrence.id ? 0 : -1}
                    className={className}
                    style={style}
                    data-occ={occurrence.id}
                    aria-label={`${occurrence.title}, ${t('cal.allDay')}`}
                    title={occurrence.title}
                  >
                    {occurrence.title || t('cal.noTitle')}
                  </div>
                )
              })}
              {laneCount > COLLAPSED_LANES && ((hidden[index] ?? 0) > 0 || expanded) ? (
                <ButtonBase
                  onClick={onToggle}
                  aria-expanded={expanded}
                  sx={{ position: 'absolute', top: 4 + limit * LANE_HEIGHT, left: `calc(${(index / count) * 100}% + 4px)`, fontSize: 11, fontWeight: 500, color: 'text.secondary', borderRadius: 1, px: 0.5, zIndex: 1 }}
                >
                  {expanded ? '–' : moreLabel(hidden[index] ?? 0)}
                </ButtonBase>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
})
