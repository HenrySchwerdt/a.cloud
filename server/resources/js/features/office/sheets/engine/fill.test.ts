import { describe, expect, test } from 'vitest'
import type { Cell } from '@/types/api'
import { posKey } from './addr'
import { fillCells } from './fill'

function sheet(entries: Record<string, Cell>) {
  return (row: number, col: number) => entries[`${row}:${col}`]
}

const value = (map: Map<number, Cell | null>, row: number, col: number) => map.get(posKey(row, col))

describe('fill', () => {
  test('a single number is copied, two numbers continue the series', () => {
    const one = fillCells(sheet({ '0:0': { v: 5 } }), { top: 0, left: 0, bottom: 0, right: 0 }, { top: 0, left: 0, bottom: 2, right: 0 })
    expect(value(one, 1, 0)).toEqual({ v: 5 })
    const two = fillCells(sheet({ '0:0': { v: 1 }, '1:0': { v: 3 } }), { top: 0, left: 0, bottom: 1, right: 0 }, { top: 0, left: 0, bottom: 4, right: 0 })
    expect([2, 3, 4].map((row) => value(two, row, 0)?.v)).toEqual([5, 7, 9])
  })
  test('weekdays and numbered text', () => {
    const days = fillCells(sheet({ '0:0': { v: 'Mo' } }), { top: 0, left: 0, bottom: 0, right: 0 }, { top: 0, left: 0, bottom: 7, right: 0 })
    expect(value(days, 6, 0)?.v).toBe('So')
    expect(value(days, 7, 0)?.v).toBe('Mo')
    const items = fillCells(sheet({ '0:0': { v: 'Item 1' } }), { top: 0, left: 0, bottom: 0, right: 0 }, { top: 0, left: 0, bottom: 2, right: 0 })
    expect(value(items, 2, 0)?.v).toBe('Item 3')
  })
  test('formulas adjust references', () => {
    const down = fillCells(sheet({ '0:1': { f: 'A1*2' } }), { top: 0, left: 1, bottom: 0, right: 1 }, { top: 0, left: 1, bottom: 2, right: 1 })
    expect(value(down, 2, 1)?.f).toBe('A3*2')
    const right = fillCells(sheet({ '0:1': { f: 'A1+$A$1' } }), { top: 0, left: 1, bottom: 0, right: 1 }, { top: 0, left: 1, bottom: 0, right: 3 })
    expect(value(right, 0, 3)?.f).toBe('C1+$A$1')
  })
  test('filling upwards reverses the series', () => {
    const up = fillCells(sheet({ '3:0': { v: 4 }, '4:0': { v: 5 } }), { top: 3, left: 0, bottom: 4, right: 0 }, { top: 1, left: 0, bottom: 4, right: 0 })
    expect([2, 1].map((row) => value(up, row, 0)?.v)).toEqual([3, 2])
  })
  test('style is kept on filled cells', () => {
    const out = fillCells(sheet({ '0:0': { v: 2, s: 7 } }), { top: 0, left: 0, bottom: 0, right: 0 }, { top: 0, left: 0, bottom: 1, right: 0 })
    expect(value(out, 1, 0)).toEqual({ v: 2, s: 7 })
  })
})
