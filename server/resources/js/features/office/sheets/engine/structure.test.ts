import { describe, expect, test } from 'vitest'
import { adjustFormula, adjustRefText } from './structure'

const insertRow = { axis: 'row', kind: 'insert', at: 2, count: 1 } as const
const deleteRow = { axis: 'row', kind: 'delete', at: 1, count: 2 } as const
const deleteCol = { axis: 'col', kind: 'delete', at: 1, count: 1 } as const

describe('references follow inserted and deleted rows and columns', () => {
  test('insert shifts references at or below the new row', () => {
    expect(adjustRefText('A2', insertRow)).toBe('A2')
    expect(adjustRefText('A3', insertRow)).toBe('A4')
    expect(adjustRefText('$A$3', insertRow)).toBe('$A$4')
  })
  test('insert inside a range grows it', () => {
    expect(adjustRefText('A1:A4', insertRow)).toBe('A1:A5')
    expect(adjustRefText('A3:A4', insertRow)).toBe('A4:A5')
  })
  test('deleting rows shrinks ranges and breaks references to deleted cells', () => {
    expect(adjustRefText('A1:A5', deleteRow)).toBe('A1:A3')
    expect(adjustRefText('A2', deleteRow)).toBe('#REF!')
    expect(adjustRefText('A4', deleteRow)).toBe('A2')
    expect(adjustRefText('A2:A3', deleteRow)).toBe('#REF!')
    expect(adjustRefText('A3:A6', deleteRow)).toBe('A2:A4')
  })
  test('columns work the same and whole rows ignore column deletes', () => {
    expect(adjustRefText('C1', deleteCol)).toBe('B1')
    expect(adjustRefText('A:C', deleteCol)).toBe('A:B')
    expect(adjustRefText('2:3', deleteCol)).toBe('2:3')
  })
  test('formulas change only references to the edited sheet', () => {
    expect(adjustFormula('SUM(A1:A4)+Daten!A3+Other!A3', 'Main', 'Main', insertRow)).toBe('SUM(A1:A5)+Daten!A3+Other!A3')
    expect(adjustFormula('SUM(A1:A4)+Daten!A3', 'Main', 'Daten', insertRow)).toBe('SUM(A1:A4)+Daten!A4')
  })
})
