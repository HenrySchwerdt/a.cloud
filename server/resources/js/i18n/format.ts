import type { Locale } from './detect'

const API_TIME_UNIT_MS = 1000
const BYTE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const
const DAY_MS = 86_400_000

export function toDate(apiTime: number): Date {
  return new Date(apiTime * API_TIME_UNIT_MS)
}

export function toApiTime(date: Date): number {
  return Math.floor(date.getTime() / API_TIME_UNIT_MS)
}

export function formatBytes(bytes: number, locale: Locale): string {
  let value = Math.max(0, bytes)
  let unit = 0
  while (value >= 1000 && unit < BYTE_UNITS.length - 1) {
    value /= 1000
    unit += 1
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1
  if (unit === 0) return `${new Intl.NumberFormat(locale).format(value)} B`
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: BYTE_UNITS[unit],
    unitDisplay: 'short',
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(value)
}

export function formatPercent(fraction: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(fraction)
}

export function formatDate(apiTime: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(toDate(apiTime))
}

export function formatDateTime(apiTime: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(toDate(apiTime))
}

export function formatModified(apiTime: number, locale: Locale, now: Date = new Date()): string {
  const date = toDate(apiTime)
  const sameDay = date.toDateString() === now.toDateString()
  if (sameDay) return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date)
  const sameYear = date.getFullYear() === now.getFullYear()
  const options: Intl.DateTimeFormatOptions = sameYear
    ? { day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', year: 'numeric' }
  return new Intl.DateTimeFormat(locale, options).format(date)
}

export function formatRelativeDay(apiTime: number, locale: Locale, now: Date = new Date()): string {
  const days = Math.round((toDate(apiTime).getTime() - now.getTime()) / DAY_MS)
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day')
}

export function formatList(items: string[], locale: Locale): string {
  return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items)
}

export type Formatter = {
  bytes: (value: number) => string
  number: (value: number) => string
  percent: (fraction: number) => string
  date: (apiTime: number) => string
  dateTime: (apiTime: number) => string
  modified: (apiTime: number) => string
  list: (items: string[]) => string
}

export function formatterFor(locale: Locale): Formatter {
  return {
    bytes: (value) => formatBytes(value, locale),
    number: (value) => formatNumber(value, locale),
    percent: (fraction) => formatPercent(fraction, locale),
    date: (apiTime) => formatDate(apiTime, locale),
    dateTime: (apiTime) => formatDateTime(apiTime, locale),
    modified: (apiTime) => formatModified(apiTime, locale),
    list: (items) => formatList(items, locale),
  }
}
