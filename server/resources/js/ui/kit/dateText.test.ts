import { describe, expect, test } from 'vitest'
import { formatDateText, formatTimeText, isoOf, parseDateText, parseTimeText, ymdOfIso } from './dateText'

describe('date text', () => {
  test('German dates read day first', () => {
    expect(parseDateText('16.12.2026', 'de')).toEqual({ year: 2026, month: 12, day: 16 })
    expect(formatDateText({ year: 2026, month: 3, day: 9 }, 'de')).toBe('09.03.2026')
  })

  test('English dates read month first', () => {
    expect(parseDateText('12/16/2026', 'en')).toEqual({ year: 2026, month: 12, day: 16 })
    expect(formatDateText({ year: 2026, month: 3, day: 9 }, 'en')).toBe('03/09/2026')
  })

  test('impossible dates are refused', () => {
    expect(parseDateText('31.02.2026', 'de')).toBeNull()
    expect(parseDateText('hello', 'en')).toBeNull()
  })

  test('times accept 930, 9:30 and 9.30', () => {
    expect(parseTimeText('9:30')).toBe(570)
    expect(parseTimeText('09.30')).toBe(570)
    expect(parseTimeText('25:00')).toBeNull()
    expect(formatTimeText(570)).toBe('09:30')
  })

  test('iso round trip', () => {
    expect(isoOf({ year: 2026, month: 1, day: 5 })).toBe('2026-01-05')
    expect(ymdOfIso('2026-01-05')).toEqual({ year: 2026, month: 1, day: 5 })
    expect(ymdOfIso('2026-13-05')).toBeNull()
  })
})
