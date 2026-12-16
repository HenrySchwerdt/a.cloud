import { describe, expect, test } from 'vitest'
import { selectColumns, single } from './selection'
import { selectionLabel } from './navigation'
import { extendTo } from './selection'

describe('name box label', () => {
  test('cell, range and whole column', () => {
    expect(selectionLabel(single({ row: 0, col: 0 }))).toBe('A1')
    expect(selectionLabel(extendTo(single({ row: 0, col: 0 }), { row: 2, col: 3 }))).toBe('A1:D3')
    expect(selectionLabel(selectColumns(1, 1, false, single({ row: 0, col: 0 })))).toBe('B:B')
  })
})
