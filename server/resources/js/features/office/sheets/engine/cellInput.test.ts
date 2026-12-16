import { describe, expect, test } from 'vitest'
import { editText, parseInput, parseNumber } from './cellInput'

describe('cell input', () => {
  test('german numbers', () => {
    expect(parseNumber('1.234,5', 'de')).toBe(1234.5)
    expect(parseNumber('1,5', 'de')).toBe(1.5)
    expect(parseNumber('1,234.5', 'en')).toBe(1234.5)
    expect(parseNumber('12a', 'de')).toBeNull()
  })
  test('types', () => {
    expect(parseInput('=SUMME(A1;2)', 'de')).toEqual({ f: 'SUM(A1,2)' })
    expect(parseInput('wahr', 'de')).toEqual({ v: true })
    expect(parseInput("'007", 'de')).toEqual({ v: '007' })
    expect(parseInput('hallo', 'de', { s: 3, v: 1 })).toEqual({ s: 3, v: 'hallo' })
    expect(parseInput('', 'de', { s: 3, v: 1 })).toEqual({ s: 3 })
    expect(parseInput('', 'de', { v: 1 })).toBeNull()
  })
  test('edit text round trips', () => {
    expect(editText({ f: 'SUM(A1,2.5)' }, 'de')).toBe('=SUMME(A1;2,5)')
    expect(editText({ v: 1.5 }, 'de')).toBe('1,5')
    expect(editText({ v: '007' }, 'de')).toBe("'007")
  })
})
