import { describe, expect, test } from 'vitest'
import { datePartsToSerial, formatNumberValue, generalText } from './numberFormat'

const fmt = (value: number, code: string, locale: 'de' | 'en' = 'en') => formatNumberValue(value, code, locale).text

describe('number formats', () => {
  test('general', () => {
    expect(generalText(1 / 3, 'en')).toBe('0.3333333333')
    expect(generalText(1234.5, 'de')).toBe('1234,5')
    expect(generalText(1e12, 'en')).toBe('1E+12')
  })
  test('fixed decimals and grouping', () => {
    expect(fmt(1234.567, '0.00')).toBe('1234.57')
    expect(fmt(1234.567, '#,##0.00')).toBe('1,234.57')
    expect(fmt(1234.567, '#,##0.00', 'de')).toBe('1.234,57')
  })
  test('percent and currency', () => {
    expect(fmt(0.256, '0%')).toBe('26%')
    expect(fmt(0.256, '0.0%', 'de')).toBe('25,6%')
    expect(fmt(1234.5, '#,##0.00 [$€-407]', 'de')).toBe('1.234,50 €')
    expect(fmt(-5, '#,##0.00;[Red]-#,##0.00')).toBe('-5.00')
  })
  test('dates', () => {
    const serial = datePartsToSerial(2024, 0, 5)
    expect(fmt(serial, 'dd.mm.yyyy')).toBe('05.01.2024')
    expect(fmt(serial, 'yyyy-mm-dd')).toBe('2024-01-05')
    expect(fmt(serial + 0.5, 'hh:mm')).toBe('12:00')
    expect(fmt(serial, 'dddd, d. mmmm yyyy', 'de')).toBe('Freitag, 5. Januar 2024')
  })
})
