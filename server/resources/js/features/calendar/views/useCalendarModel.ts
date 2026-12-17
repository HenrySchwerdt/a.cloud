import { useStoreState, type CalendarEnv } from '../state/env'
import { isMe } from '../engine/identity'
import { suggestSlots, type Suggestion } from '../engine/availability'
import { indexFor, occurrencesBetween } from '../engine/index'
import type { BusyInterval, Person } from '../engine/model'
import type { Occurrence } from '../engine/occurrence'
import { dayNumberOf, MS_DAY, MS_MINUTE, isoWeekday, zoneTable } from '../engine/time'
import type { Interval } from '../interaction/machine'
import { gridDays, isGridView, monthWeekStarts, visibleRange } from '../state/range'
import type { StoreState } from '../state/store'
import type { ViewState } from '../state/viewState'
import { FIND_WINDOW_MS, laneSignal } from '../ui/FindTimePanel'
import type { Lane } from './DayColumns'

export type CalendarModel = {
  state: StoreState
  occurrences: Occurrence[]
  occurrenceMap: Map<string, Occurrence>
  colors: Map<string, string>
  editableCalendars: Set<string>
  days: number[]
  weekStarts: number[]
  range: { fromDay: number; toDay: number }
  lanes: Lane[]
  suggestions: Suggestion[]
  suggestionInterval: Interval | null
  today: number
  workStart: number
  workEnd: number
}

function busyOf(occurrences: readonly Occurrence[]): BusyInterval[] {
  return occurrences
    .filter((o) => o.busy && !o.allDay && o.myStatus !== 'declined' && o.kind !== 'holiday')
    .map((o): BusyInterval => ({ start: o.startMs, end: o.endMs, status: o.status === 'tentative' || o.myStatus === 'tentative' ? 'tentative' : 'busy' }))
    .sort((a, b) => a.start - b.start)
}

export function useCalendarModel(env: CalendarEnv, view: ViewState): CalendarModel {
  const state = useStoreState(env.store)
  const zone = env.displayZone
  const table = zoneTable(zone)
  const ctx = { displayZone: zone, myAddresses: env.myAddresses }
  const index = indexFor(state.events)
  const range = visibleRange(view.view, view.anchorDay, env.weekStart)
  const visible = new Set(state.calendars.filter((calendar) => calendar.isVisible).map((calendar) => calendar.id))
  const occurrences = occurrencesBetween(index, table.localToInstant(range.fromDay * MS_DAY), table.localToInstant(range.toDay * MS_DAY), ctx).filter((o) => visible.has(o.calendarId))

  const me = env.people.find((person) => isMe(env.myAddresses, person.email))
  const find = view.findTime
  let suggestions: Suggestion[] = []
  let lanes: Lane[] = []
  if (find.open && me) {
    const from = Math.ceil(env.now / (30 * MS_MINUTE)) * 30 * MS_MINUTE
    const meBusy = busyOf(occurrencesBetween(index, from - MS_DAY, from + FIND_WINDOW_MS, ctx).filter((o) => visible.has(o.calendarId)))
    const people: Person[] = [me, ...find.people.map((id) => env.people.find((person) => person.id === id)).filter((person): person is Person => person !== undefined)]
    const busy = new Map(env.busy)
    busy.set(me.id, meBusy)
    suggestions = suggestSlots(people, busy, { fromMs: from, toMs: from + FIND_WINDOW_MS, durationMinutes: find.duration, stepMinutes: 30, limit: 6, organizerZone: zone, allowOutsideHours: find.relax })
    lanes = people.map((person) => ({ id: person.id, name: person.name, signal: laneSignal(person), person, busy: busy.get(person.id) ?? [] }))
  }
  const picked = find.picked === null ? undefined : suggestions[find.picked]
  const suggestionInterval: Interval | null = picked
    ? { start: Math.round(table.instantToLocal(picked.startMs) / MS_MINUTE), end: Math.round(table.instantToLocal(picked.endMs) / MS_MINUTE), allDay: false }
    : null
  const hours: ReadonlyArray<readonly [number, number]> = me?.workingHours[isoWeekday(view.anchorDay)] ?? me?.workingHours[1] ?? [[env.prefs.workStart, env.prefs.workEnd]]
  return {
    state,
    occurrences,
    occurrenceMap: new Map(occurrences.map((o) => [o.id, o])),
    colors: new Map(state.calendars.map((calendar) => [calendar.id, calendar.color])),
    editableCalendars: new Set(state.calendars.filter((calendar) => calendar.rights.mayWriteAll).map((calendar) => calendar.id)),
    days: isGridView(view.view) ? gridDays(view.view, view.anchorDay, env.weekStart).filter((day) => env.prefs.showWeekends || isoWeekday(day) < 6) : [],
    weekStarts: monthWeekStarts(view.anchorDay, env.weekStart),
    range,
    lanes,
    suggestions,
    suggestionInterval,
    today: dayNumberOf(table.instantToLocal(env.now)),
    workStart: hours[0]?.[0] ?? 540,
    workEnd: hours[hours.length - 1]?.[1] ?? 1080,
  }
}
