import { call } from '@/http/client'
import type { EventRange } from '@/types/api'
import type { CalendarEvent } from '../engine/model'

export async function loadRange(fromMs: number, toMs: number, calendarIds: readonly string[]): Promise<CalendarEvent[]> {
  const query = new URLSearchParams({ from: String(fromMs), to: String(toMs), calendars: calendarIds.join(',') })
  const range = await call<EventRange>('get', `/calendar/events?${query.toString()}`)
  return range.events
}
