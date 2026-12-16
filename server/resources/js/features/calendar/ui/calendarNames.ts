import type { CalendarMessageKey } from '../messages'

const KEYS: Record<string, CalendarMessageKey> = {
  team: 'cal.calendar.team',
  private: 'cal.calendar.private',
  holidays: 'cal.calendar.holidays',
  rooms: 'cal.calendar.rooms',
  sales: 'cal.calendar.sales',
  projects: 'cal.calendar.projects',
  birthdays: 'cal.calendar.birthdays',
}

export function calendarNameKey(id: string): CalendarMessageKey | null {
  return KEYS[id] ?? null
}
