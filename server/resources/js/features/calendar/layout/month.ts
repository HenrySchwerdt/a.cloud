import { packBars } from './bars'
import { isBar } from './kinds'
import type { Occurrence } from '../engine/occurrence'

export type MonthBar = {
  occurrence: Occurrence
  fromColumn: number
  toColumn: number
  lane: number
  continuesBefore: boolean
  continuesAfter: boolean
}

export type MonthLine = { occurrence: Occurrence; column: number; lane: number; continuesBefore: boolean; continuesAfter: boolean }

export type MonthWeek = { weekStart: number; bars: MonthBar[]; lines: MonthLine[]; more: number[]; totals: number[] }

function placeDay(
  barEntries: readonly { occurrence: Occurrence; lane: number }[],
  lines: readonly Occurrence[],
  capacity: number,
): { bars: Map<string, number>; lines: Map<string, number>; total: number } {
  const total = barEntries.length + lines.length
  const visible = total <= capacity ? capacity : capacity - 1
  const slots: (string | null)[] = Array.from({ length: Math.max(0, visible) }, () => null)
  const barLanes = new Map<string, number>()
  const lineLanes = new Map<string, number>()
  const overflowing: Occurrence[] = []
  for (const entry of barEntries) {
    if (entry.lane < slots.length) {
      slots[entry.lane] = entry.occurrence.id
      barLanes.set(entry.occurrence.id, entry.lane)
    } else overflowing.push(entry.occurrence)
  }
  const fill = (occurrence: Occurrence, into: Map<string, number>) => {
    const free = slots.indexOf(null)
    if (free === -1) return
    slots[free] = occurrence.id
    into.set(occurrence.id, free)
  }
  overflowing.forEach((occurrence) => fill(occurrence, barLanes))
  lines.forEach((occurrence) => fill(occurrence, lineLanes))
  return { bars: barLanes, lines: lineLanes, total }
}

export function layoutMonthWeek(occurrences: readonly Occurrence[], weekStart: number, capacity: number): MonthWeek {
  const weekEnd = weekStart + 7
  const barSegments = packBars(occurrences, weekStart, weekEnd)
  const lineSource = occurrences
    .filter((o) => !isBar(o) && o.startDay < weekEnd && o.endDay > weekStart)
    .sort((a, b) => a.startMs - b.startMs || (a.id < b.id ? -1 : 1))
  const bars: MonthBar[] = []
  const lines: MonthLine[] = []
  const more: number[] = []
  const totals: number[] = []
  const perDayBars = new Map<string, Map<number, number>>()
  for (let column = 0; column < 7; column += 1) {
    const day = weekStart + column
    const barEntries = barSegments.filter((s) => s.startDay <= day && s.endDay > day).map((s) => ({ occurrence: s.occurrence, lane: s.lane }))
    const dayLines = lineSource.filter((o) => day >= o.startDay && day < o.endDay)
    const placed = placeDay(barEntries, dayLines, capacity)
    totals.push(placed.total)
    more.push(placed.total - placed.bars.size - placed.lines.size)
    placed.bars.forEach((lane, id) => {
      const days = perDayBars.get(id) ?? new Map<number, number>()
      days.set(column, lane)
      perDayBars.set(id, days)
    })
    for (const occurrence of dayLines) {
      const lane = placed.lines.get(occurrence.id)
      if (lane === undefined) continue
      lines.push({ occurrence, column, lane, continuesBefore: day > occurrence.startDay, continuesAfter: day < occurrence.endDay - 1 })
    }
  }
  for (const segment of barSegments) {
    const days = perDayBars.get(segment.occurrence.id)
    if (!days) continue
    let run: MonthBar | null = null
    for (let column = segment.startDay - weekStart; column < segment.endDay - weekStart; column += 1) {
      const lane = days.get(column)
      if (lane === undefined) {
        run = null
        continue
      }
      if (run && run.lane === lane && run.toColumn === column - 1) {
        run.toColumn = column
        run.continuesAfter = segment.continuesAfter || column < segment.endDay - weekStart - 1
        continue
      }
      run = {
        occurrence: segment.occurrence,
        fromColumn: column,
        toColumn: column,
        lane,
        continuesBefore: segment.continuesBefore || column > segment.startDay - weekStart,
        continuesAfter: segment.continuesAfter || column < segment.endDay - weekStart - 1,
      }
      bars.push(run)
    }
  }
  return { weekStart, bars, lines, more, totals }
}
