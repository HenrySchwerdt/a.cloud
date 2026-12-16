import { describe, expect, test } from 'vitest'
import { activePreset, currencyCode, example, lessDecimals, moreDecimals, PRESETS } from './formats'

describe('number format presets', () => {
  test('examples render in the locale', () => {
    const find = (id: string) => PRESETS.find((preset) => preset.id === id)
    const number = find('number')
    const date = find('date')
    expect(number && example(number, 'de')).toBe('1.000,12')
    expect(number && example(number, 'en')).toBe('1,000.12')
    expect(date && example(date, 'de')).toBe('26.09.2008')
  })
  test('currency follows the locale', () => {
    expect(currencyCode('de', 2)).toBe('#,##0.00 [$€-407]')
    expect(activePreset('#,##0.00 [$€-407]', 'de')).toBe('currency')
    expect(activePreset('0.000', 'de')).toBe('custom')
  })
  test('decimal buttons change the code', () => {
    expect(moreDecimals(null, 'de')).toBe('0.0')
    expect(moreDecimals('0.00', 'de')).toBe('0.000')
    expect(lessDecimals('#,##0.00', 'de')).toBe('#,##0.0')
    expect(lessDecimals('0', 'de')).toBe('0')
    expect(moreDecimals('0.00%', 'de')).toBe('0.000%')
  })
})
