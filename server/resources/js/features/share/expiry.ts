import { toApiTime, toDate } from '@/i18n/format'

const pad = (value: number): string => String(value).padStart(2, '0')

export function dateInputValue(apiTime: number | null): string {
  if (apiTime === null) return ''
  const date = toDate(apiTime)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function expiryFromInput(value: string): number | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const [, year, month, day] = match
  return toApiTime(new Date(Number(year), Number(month) - 1, Number(day), 23, 59, 59))
}
