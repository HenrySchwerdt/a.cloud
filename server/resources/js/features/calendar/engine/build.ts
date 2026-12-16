import { EVENT_DEFAULTS, type CalendarEvent, type EventFields } from './model'

export function makeEvent(id: string, fields: Partial<EventFields> & Partial<Omit<CalendarEvent, keyof EventFields>>): CalendarEvent {
  return {
    ...EVENT_DEFAULTS,
    id,
    uid: `${id}@a.cloud`,
    calendarId: 'work',
    recurrenceRules: [],
    excludedRecurrenceRules: [],
    recurrenceOverrides: {},
    sequence: 0,
    updated: '2026-01-01T00:00:00',
    ...fields,
  }
}

import { expandEvent } from './expand'
import type { Occurrence } from './occurrence'
import { formatLocal, MS_DAY } from './time'

export function makeOccurrence(id: string, startMs: number, endMs: number, options: { allDay?: boolean; zone?: string } = {}): Occurrence {
  const zone = options.zone ?? 'UTC'
  if (options.allDay) {
    const days = Math.max(1, Math.round((endMs - startMs) / MS_DAY))
    const event = makeEvent(id, { start: formatLocal(Math.floor(startMs / MS_DAY) * MS_DAY), showWithoutTime: true, duration: `P${days}D`, timeZone: null })
    const found = expandEvent(event, startMs - 400 * MS_DAY, endMs + 400 * MS_DAY, { displayZone: zone, myAddresses: [] })[0]
    if (!found) throw new Error('all-day occurrence missing')
    return found
  }
  const seconds = Math.round((endMs - startMs) / 1000)
  const event = makeEvent(id, { start: formatLocal(startMs), timeZone: 'UTC', duration: `PT${seconds}S` })
  const found = expandEvent(event, startMs - 1, endMs + 1, { displayZone: zone, myAddresses: [] })[0]
  if (!found) throw new Error('timed occurrence missing')
  return found
}
