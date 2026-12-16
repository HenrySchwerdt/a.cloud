import { Temporal } from './temporal'

export const MS_MINUTE = 60_000
export const MS_HOUR = 3_600_000
export const MS_DAY = 86_400_000
const TABLE_FROM = Date.UTC(2000, 0, 1)
const TABLE_TO = Date.UTC(2050, 0, 1)
const TABLE_PAD = 366 * MS_DAY

export type ZoneId = string

export class ZoneTable {
  readonly zone: ZoneId
  private times: number[] = []
  private offsets: number[] = []
  private lo = 0
  private hi = 0

  constructor(zone: ZoneId) {
    this.zone = zone
    this.build(TABLE_FROM, TABLE_TO)
  }

  private build(from: number, to: number): void {
    const times: number[] = [Number.NEGATIVE_INFINITY]
    const offsets: number[] = []
    let cursor = Temporal.Instant.fromEpochMilliseconds(from).toZonedDateTimeISO(this.zone)
    offsets.push(cursor.offsetNanoseconds / 1e6)
    for (;;) {
      const next = cursor.getTimeZoneTransition('next')
      if (!next || next.epochMilliseconds > to) break
      times.push(next.epochMilliseconds)
      offsets.push(next.offsetNanoseconds / 1e6)
      cursor = next
    }
    this.times = times
    this.offsets = offsets
    this.lo = from
    this.hi = to
  }

  private cover(ms: number): void {
    if (ms >= this.lo && ms <= this.hi) return
    this.build(Math.min(this.lo, ms - TABLE_PAD), Math.max(this.hi, ms + TABLE_PAD))
  }

  offsetAt(ms: number): number {
    this.cover(ms)
    let low = 0
    let high = this.times.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if ((this.times[mid] ?? 0) <= ms) low = mid
      else high = mid - 1
    }
    return this.offsets[low] ?? 0
  }

  localToInstant(local: number): number {
    const before = this.offsetAt(local - MS_DAY)
    const after = this.offsetAt(local + MS_DAY)
    const first = local - before
    const second = local - after
    const firstValid = this.offsetAt(first) === before
    const secondValid = this.offsetAt(second) === after
    if (firstValid && secondValid) return Math.min(first, second)
    if (firstValid) return first
    if (secondValid) return second
    return first
  }

  instantToLocal(ms: number): number {
    return ms + this.offsetAt(ms)
  }

  isAmbiguous(local: number): boolean {
    const before = this.offsetAt(local - MS_DAY)
    const after = this.offsetAt(local + MS_DAY)
    if (before === after) return false
    return this.offsetAt(local - before) === before && this.offsetAt(local - after) === after
  }

  isGap(local: number): boolean {
    const before = this.offsetAt(local - MS_DAY)
    const after = this.offsetAt(local + MS_DAY)
    if (before === after) return false
    return this.offsetAt(local - before) !== before && this.offsetAt(local - after) !== after
  }
}

const tables = new Map<ZoneId, ZoneTable>()

export function zoneTable(zone: ZoneId): ZoneTable {
  const known = tables.get(zone)
  if (known) return known
  const created = new ZoneTable(zone)
  tables.set(zone, created)
  return created
}

export function isValidZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

export function dayNumberOf(local: number): number {
  return Math.floor(local / MS_DAY)
}

export function localOfDay(day: number): number {
  return day * MS_DAY
}

export function isoWeekday(day: number): number {
  return (((day + 3) % 7) + 7) % 7 + 1
}

export type YearMonthDay = { year: number; month: number; day: number }

export function ymdOfDay(day: number): YearMonthDay {
  const date = new Date(day * MS_DAY)
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

export function dayOfYmd(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / MS_DAY)
}

export function addMonthsToDay(day: number, months: number): number {
  const { year, month, day: dom } = ymdOfDay(day)
  const target = dayOfYmd(year, month + months, 1)
  const length = ymdOfDay(dayOfYmd(year, month + months + 1, 1) - 1).day
  return target + Math.min(dom, length) - 1
}

export function monthStartDay(day: number): number {
  const { year, month } = ymdOfDay(day)
  return dayOfYmd(year, month, 1)
}

export function daysInMonthOf(day: number): number {
  const { year, month } = ymdOfDay(day)
  return dayOfYmd(year, month + 1, 1) - dayOfYmd(year, month, 1)
}

export function startOfWeekDay(day: number, weekStart: number): number {
  const offset = (isoWeekday(day) - weekStart + 7) % 7
  return day - offset
}

export function isoWeekNumber(day: number): number {
  const thursday = day - (isoWeekday(day) - 4)
  const { year } = ymdOfDay(thursday)
  return Math.floor((thursday - dayOfYmd(year, 1, 1)) / 7) + 1
}

export function parseLocal(text: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(text)
  if (!match) return Number.NaN
  const [, y, mo, d, h = '0', mi = '0', s = '0'] = match
  return Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))
}

export function formatLocal(local: number): string {
  return new Date(local).toISOString().slice(0, 19)
}

export function formatLocalDate(day: number): string {
  return new Date(day * MS_DAY).toISOString().slice(0, 10)
}

export function minutesOfLocal(local: number): number {
  return (local - dayNumberOf(local) * MS_DAY) / MS_MINUTE
}

export type Duration = { days: number; ms: number }

export function parseDuration(text: string): Duration {
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(text)
  if (!match) return { days: 0, ms: 0 }
  const [, w = '0', d = '0', h = '0', m = '0', s = '0'] = match
  return {
    days: Number(w) * 7 + Number(d),
    ms: Number(h) * MS_HOUR + Number(m) * MS_MINUTE + Math.round(Number(s) * 1000),
  }
}

export function formatDuration(duration: Duration): string {
  const hours = Math.floor(duration.ms / MS_HOUR)
  const minutes = Math.floor((duration.ms % MS_HOUR) / MS_MINUTE)
  const seconds = Math.round((duration.ms % MS_MINUTE) / 1000)
  const date = duration.days > 0 ? `${duration.days}D` : ''
  const time = `${hours > 0 ? `${hours}H` : ''}${minutes > 0 ? `${minutes}M` : ''}${seconds > 0 ? `${seconds}S` : ''}`
  if (!date && !time) return 'PT0S'
  return `P${date}${time ? `T${time}` : ''}`
}
