import { MS_DAY } from '../engine/time'
import type { Occurrence } from '../engine/occurrence'

export type { Occurrence }

export function isBar(occurrence: Occurrence): boolean {
  return occurrence.allDay || occurrence.endMs - occurrence.startMs >= MS_DAY
}
