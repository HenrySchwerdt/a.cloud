import { describe, expect, test } from 'vitest'
import { click, edge, extendTo, selectColumns, single, step, stepInside } from './selection'

const dims = { rows: 100, cols: 26 }

describe('selection', () => {
  test('shift extends from the anchor and keeps the active cell', () => {
    const start = single({ row: 2, col: 2 })
    const extended = extendTo(extendTo(start, { row: 5, col: 4 }), { row: 0, col: 0 })
    expect(extended.ranges).toEqual([{ top: 0, left: 0, bottom: 2, right: 2 }])
    expect(extended.active).toEqual({ row: 2, col: 2 })
  })
  test('cmd-click adds ranges', () => {
    const selection = click({ row: 4, col: 4 }, true, single({ row: 1, col: 1 }))
    expect(selection.ranges).toHaveLength(2)
  })
  test('edge jump follows blocks of data like Sheets', () => {
    const data = new Set(['0:0', '1:0', '2:0', '5:0'])
    const has = (row: number, col: number) => data.has(`${row}:${col}`)
    expect(edge({ row: 0, col: 0 }, 'down', dims, has)).toEqual({ row: 2, col: 0 })
    expect(edge({ row: 2, col: 0 }, 'down', dims, has)).toEqual({ row: 5, col: 0 })
    expect(edge({ row: 5, col: 0 }, 'down', dims, has)).toEqual({ row: 99, col: 0 })
    expect(edge({ row: 3, col: 0 }, 'up', dims, has)).toEqual({ row: 2, col: 0 })
  })
  test('enter and tab move inside a multi cell range', () => {
    let selection = extendTo(single({ row: 1, col: 1 }), { row: 2, col: 2 })
    selection = stepInside(selection, true, false, dims)
    expect(selection.active).toEqual({ row: 2, col: 1 })
    selection = stepInside(selection, true, false, dims)
    expect(selection.active).toEqual({ row: 1, col: 2 })
    expect(selection.ranges).toHaveLength(1)
  })
  test('steps stop at the sheet edge and columns select whole', () => {
    expect(step({ row: 0, col: 0 }, 'up', dims)).toEqual({ row: 0, col: 0 })
    expect(selectColumns(1, 3, false, single({ row: 0, col: 0 })).ranges[0]?.left).toBe(1)
  })
})
