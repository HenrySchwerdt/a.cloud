import { isBar } from './kinds'
import type { Occurrence } from '../engine/occurrence'

export type BarSegment = {
  occurrence: Occurrence
  startDay: number
  endDay: number
  lane: number
  continuesBefore: boolean
  continuesAfter: boolean
}

export function compareBars(a: Occurrence, b: Occurrence): number {
  if (a.startDay !== b.startDay) return a.startDay - b.startDay
  const lengthA = a.endDay - a.startDay
  const lengthB = b.endDay - b.startDay
  if (lengthA !== lengthB) return lengthB - lengthA
  if (a.startMs !== b.startMs) return a.startMs - b.startMs
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function packBars(occurrences: readonly Occurrence[], from: number, to: number): BarSegment[] {
  const bars = occurrences.filter((o) => isBar(o) && o.startDay < to && o.endDay > from).sort(compareBars)
  const laneEnds: number[] = []
  return bars.map((occurrence) => {
    const startDay = Math.max(occurrence.startDay, from)
    const endDay = Math.min(occurrence.endDay, to)
    let lane = laneEnds.findIndex((end) => end <= startDay)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(endDay)
    } else laneEnds[lane] = endDay
    return { occurrence, startDay, endDay, lane, continuesBefore: occurrence.startDay < from, continuesAfter: occurrence.endDay > to }
  })
}

export function barLaneCount(segments: readonly BarSegment[]): number {
  return segments.reduce((max, segment) => Math.max(max, segment.lane + 1), 0)
}
