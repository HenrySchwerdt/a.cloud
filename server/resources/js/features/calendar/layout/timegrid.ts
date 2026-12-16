import { packColumns, type Placement } from './columns'
import { segmentsForDay, type Segment } from './day'
import type { Occurrence } from '../engine/occurrence'

export type Block = Segment & { column: number; columns: number; span: number }

export type DayLayout = { day: number; blocks: Block[] }

export function layoutDay(occurrences: readonly Occurrence[], zone: string, day: number, minLengthMinutes: number): DayLayout {
  const segments = segmentsForDay(occurrences, zone, day)
  const byId = new Map(segments.map((segment) => [segment.occurrence.id, segment]))
  const placements: Placement[] = packColumns(
    segments.map((segment) => ({ id: segment.occurrence.id, start: segment.startMinute, end: segment.endMinute })),
    minLengthMinutes,
  )
  const blocks: Block[] = []
  for (const placement of placements) {
    const segment = byId.get(placement.id)
    if (segment) blocks.push({ ...segment, column: placement.column, columns: placement.columns, span: placement.span })
  }
  return { day, blocks }
}

export function layoutDays(occurrences: readonly Occurrence[], zone: string, days: readonly number[], minLengthMinutes: number): DayLayout[] {
  return days.map((day) => layoutDay(occurrences, zone, day, minLengthMinutes))
}
