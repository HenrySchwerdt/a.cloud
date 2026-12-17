import { memo, type ReactNode } from 'react'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { useEnv } from '../state/env'
import type { BarSegment } from '../layout/bars'
import { DEFAULT_COLOR, signalFor } from '../ui/palette'
import { gutterColumns } from './geometry'
import { chipClass, SignalBar } from './chip'

export const LANE_HEIGHT = 22
const COLLAPSED_LANES = 3

type Props = {
  second: boolean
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

export const AllDayRow = memo(function AllDayRow({ second, days, bars, colors, selectedId, expanded, onToggle, register, tabbableId, moreLabel, ghost }: Props) {
  const { fmt, t } = useEnv()
  const laneCount = bars.reduce((max, bar) => Math.max(max, bar.lane + 1), 0)
  const limit = expanded ? laneCount : Math.min(laneCount, COLLAPSED_LANES)
  const rows = Math.max(1, limit + (laneCount > COLLAPSED_LANES ? 1 : 0))
  const first = days[0] ?? 0
  const count = days.length
  const hidden = days.map((day) => bars.filter((bar) => bar.lane >= limit && bar.startDay <= day && bar.endDay > day).length)
  return (
    <div className="grid border-t border-border" style={gutterColumns(second)}>
      <div className="flex items-start justify-end pt-1.5 pr-2 text-xs text-subtle" />
      <div className="relative grid" style={{ height: rows * LANE_HEIGHT + 8, gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }} data-zone="allday" role="row">
        {days.map((day, index) => {
          const mine = bars.filter((bar) => bar.lane < limit && Math.max(bar.startDay, first) === day)
          return (
            <div key={day} role="gridcell" aria-label={`${fmt.dayLong(day)}, ${t('cal.allDay')}`} className="border-l border-border">
              {index === 0 ? ghost : null}
              {mine.map((bar) => {
                const occurrence = bar.occurrence
                const signal = signalFor(occurrence.color ?? colors.get(occurrence.calendarId) ?? DEFAULT_COLOR)
                return (
                  <div
                    key={occurrence.id}
                    ref={(element) => register(occurrence.id, element)}
                    role="button"
                    tabIndex={tabbableId === occurrence.id ? 0 : -1}
                    className={cn(chipClass(occurrence, selectedId === occurrence.id), 'h-5 truncate pr-1.5 pl-2.5 text-xs leading-5 font-medium whitespace-nowrap', bar.continuesBefore && 'rounded-l-none', bar.continuesAfter && 'rounded-r-none')}
                    style={{ top: 4 + bar.lane * LANE_HEIGHT, left: `calc(${((bar.startDay - first) / count) * 100}% + 2px)`, width: `calc(${((bar.endDay - bar.startDay) / count) * 100}% - 4px)` }}
                    data-occ={occurrence.id}
                    aria-label={`${occurrence.title}, ${t('cal.allDay')}`}
                    title={occurrence.title}
                  >
                    <SignalBar signal={signal} />
                    {occurrence.title || t('cal.noTitle')}
                  </div>
                )
              })}
              {laneCount > COLLAPSED_LANES && ((hidden[index] ?? 0) > 0 || expanded) ? (
                <RowButton
                  onClick={onToggle}
                  aria-expanded={expanded}
                  className="absolute z-1 min-h-0 w-auto text-xs font-medium text-muted-foreground"
                  style={{ top: 4 + limit * LANE_HEIGHT, left: `calc(${(index / count) * 100}% + 4px)` }}
                >
                  {expanded ? '–' : moreLabel(hidden[index] ?? 0)}
                </RowButton>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
})
