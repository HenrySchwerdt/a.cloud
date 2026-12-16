import type { EventKind, FreeBusyStatus, Participant, Person, RecurrenceRule } from '../engine/model'
import type { Occurrence } from '../engine/occurrence'
import { formatLocalDate, MS_MINUTE, parseLocal } from '../engine/time'
import type { Interval } from '../interaction/machine'

export type RepeatChoice = 'none' | 'daily' | 'weekdays' | 'weekly' | 'biweekly' | 'monthly' | 'yearly'

export type EditorDraft = {
  occurrenceId: string | null
  title: string
  calendarId: string
  allDay: boolean
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  repeat: RepeatChoice
  location: string
  description: string
  busy: FreeBusyStatus
  kind: EventKind
  guests: string[]
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function clock(minuteOfDay: number): string {
  return `${pad(Math.floor(minuteOfDay / 60))}:${pad(minuteOfDay % 60)}`
}

export function draftFromInterval(interval: Interval, calendarId: string, title: string, guests: string[] = []): EditorDraft {
  const startDay = Math.floor(interval.start / 1440)
  const endMinute = interval.allDay ? interval.end - 1440 : interval.end
  const endDay = Math.floor(endMinute / 1440)
  return {
    occurrenceId: null,
    title,
    calendarId,
    allDay: interval.allDay,
    startDate: formatLocalDate(startDay),
    startTime: clock(interval.start - startDay * 1440),
    endDate: formatLocalDate(endDay),
    endTime: clock(endMinute - endDay * 1440),
    repeat: 'none',
    location: '',
    description: '',
    busy: 'busy',
    kind: 'event',
    guests,
  }
}

export function draftFromOccurrence(occurrence: Occurrence, interval: Interval, people: readonly Person[]): EditorDraft {
  const emails = new Set(Object.values(occurrence.source.participants).map((participant) => participant.email))
  const base = draftFromInterval(interval, occurrence.calendarId, occurrence.title, people.filter((person) => emails.has(person.email)).map((person) => person.id))
  return {
    ...base,
    occurrenceId: occurrence.id,
    location: occurrence.location,
    description: occurrence.source.description,
    busy: occurrence.busy ? 'busy' : 'free',
    kind: occurrence.kind,
    repeat: occurrence.recurring ? 'weekly' : 'none',
  }
}

export function intervalFromDraft(draft: EditorDraft): Interval {
  const startDay = parseLocal(`${draft.startDate}T00:00:00`) / (MS_MINUTE * 1440)
  const endDay = parseLocal(`${draft.endDate}T00:00:00`) / (MS_MINUTE * 1440)
  if (draft.allDay) return { start: startDay * 1440, end: (Math.max(endDay, startDay) + 1) * 1440, allDay: true }
  const [sh = 0, sm = 0] = draft.startTime.split(':').map(Number)
  const [eh = 0, em = 0] = draft.endTime.split(':').map(Number)
  const start = startDay * 1440 + sh * 60 + sm
  const end = endDay * 1440 + eh * 60 + em
  return { start, end: Math.max(end, start + 15), allDay: false }
}

export function rulesFor(choice: RepeatChoice): RecurrenceRule[] {
  switch (choice) {
    case 'none':
      return []
    case 'daily':
      return [{ frequency: 'daily' }]
    case 'weekdays':
      return [{ frequency: 'weekly', byDay: [{ day: 'mo' }, { day: 'tu' }, { day: 'we' }, { day: 'th' }, { day: 'fr' }] }]
    case 'weekly':
      return [{ frequency: 'weekly' }]
    case 'biweekly':
      return [{ frequency: 'weekly', interval: 2 }]
    case 'monthly':
      return [{ frequency: 'monthly' }]
    case 'yearly':
      return [{ frequency: 'yearly' }]
  }
}

export function participantsFor(guests: readonly string[], people: readonly Person[], myEmail: string): Record<string, Participant> {
  const chosen = people.filter((person) => guests.includes(person.id) || person.email === myEmail)
  if (chosen.length <= 1 && !guests.length) return {}
  return Object.fromEntries(
    chosen.map((person): [string, Participant] => [
      person.id,
      {
        name: person.name,
        email: person.email,
        roles: person.email === myEmail ? ['owner'] : ['attendee'],
        participationStatus: person.email === myEmail ? 'accepted' : 'needs-action',
        kind: 'individual',
      },
    ]),
  )
}
