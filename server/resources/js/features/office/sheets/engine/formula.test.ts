import { describe, expect, test } from 'vitest'
import { cycleAt, shiftFormula, toCanonical, toDisplay, tokenize } from './formula'

describe('formula localisation', () => {
  test('german input becomes canonical', () => {
    expect(toCanonical('SUMME(A1:A3;2,5)', 'de')).toBe('SUM(A1:A3,2.5)')
    expect(toCanonical('WENN(A1>1;WAHR;"a;b")', 'de')).toBe('IF(A1>1,TRUE,"a;b")')
  })
  test('english names are accepted in a german sheet', () => {
    expect(toCanonical('sum(A1,B1)', 'de')).toBe('SUM(A1,B1)')
    expect(toCanonical('SUM(A1;B1)', 'en')).toBe('SUM(A1,B1)')
  })
  test('canonical shows in the locale', () => {
    expect(toDisplay('SUM(A1:A3,2.5)', 'de')).toBe('SUMME(A1:A3;2,5)')
    expect(toDisplay('IF(A1>1,TRUE,"a,b")', 'de')).toBe('WENN(A1>1;WAHR;"a,b")')
    expect(toDisplay('SUM(A1:A3,2.5)', 'en')).toBe('SUM(A1:A3,2.5)')
  })
  test('commas between canonical arguments are separators, not decimal commas', () => {
    expect(toDisplay('SUM(2024,12,25)', 'de')).toBe('SUMME(2024;12;25)')
    expect(toDisplay('ROUND(1.5,0)', 'de')).toBe('RUNDEN(1,5;0)')
  })
  test('sheet references and whole columns are refs', () => {
    const refs = tokenize("Tabelle1!A1+'My Sheet'!$B$2:C3+A:A+3:5").filter((token) => token.kind === 'ref').map((token) => token.text)
    expect(refs).toEqual(['Tabelle1!A1', "'My Sheet'!$B$2:C3", 'A:A', '3:5'])
  })
})

describe('reference shifting', () => {
  test('relative parts move, absolute stay', () => {
    expect(shiftFormula('A1+$B$2+A$3+$C4', 1, 1)).toBe('B2+$B$2+B$3+$C5')
  })
  test('leaving the sheet gives #REF!', () => {
    expect(shiftFormula('A1+1', -1, 0)).toBe('#REF!+1')
  })
  test('F4 cycles through the four forms', () => {
    const forms = ['=A1', '=$A$1', '=A$1', '=$A1', '=A1']
    let text = forms[0] ?? ''
    for (const expected of forms.slice(1)) {
      const next = cycleAt(text, text.length)
      expect(next?.text).toBe(expected)
      text = next?.text ?? ''
    }
  })
})
