import { describe, expect, test } from 'vitest'
import { acceptSuggestion, signatureAt, suggest } from './suggest'

describe('function suggestions', () => {
  test('=SU lists german names with the shortest first', () => {
    const result = suggest('=SU', 3, 'de')
    expect(result?.items[0]?.name).toBe('SUMME')
    expect(result?.items.map((item) => item.name)).toContain('SUMMEWENN')
  })
  test('english prefixes find german names in a german sheet', () => {
    expect(suggest('=SUM', 4, 'de')?.items.map((item) => item.name)).toContain('SUMME')
    expect(suggest('=sumi', 5, 'en')?.items.map((item) => item.name)).toContain('SUMIF')
  })
  test('cell references and plain text give nothing', () => {
    expect(suggest('=A1', 3, 'de')).toBeNull()
    expect(suggest('abc', 3, 'de')).toBeNull()
  })
  test('tab inserts name and parenthesis', () => {
    const result = suggest('=1+SU', 5, 'de')
    expect(result && acceptSuggestion('=1+SU', result, 0, 5, 'de')).toEqual({ text: '=1+SUMME(', caret: 9 })
  })
  test('signature help follows the argument', () => {
    expect(signatureAt('=SUMME(A1;', 10)?.argument).toBe(1)
    expect(signatureAt('=WENN(SUMME(A1;B1);', 19)?.info.en).toBe('IF')
    expect(signatureAt('=WENN(SUMME(A1;B1);', 19)?.argument).toBe(1)
    expect(signatureAt('=1+2', 4)).toBeNull()
  })
})
