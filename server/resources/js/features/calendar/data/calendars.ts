import { call } from '@/http/client'
import type { CalendarView, CreateCalendarRequest, UpdateCalendarRequest } from '@/types/api'

export const calendarsApi = {
  list: () => call<CalendarView[]>('get', '/calendar/calendars'),
  create: (body: CreateCalendarRequest) => call<CalendarView>('post', '/calendar/calendars', body),
  update: (id: string, body: UpdateCalendarRequest) => call<CalendarView>('put', `/calendar/calendars/${encodeURIComponent(id)}`, body),
  remove: (id: string) => call<null>('delete', `/calendar/calendars/${encodeURIComponent(id)}`),
}
