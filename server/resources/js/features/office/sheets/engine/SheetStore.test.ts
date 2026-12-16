import { describe, expect, test } from 'vitest'
import type { Cell, Sheet } from '@/types/api'
import type { FromWorker } from '../calc/protocol'
import type { SheetsModel } from '../model'
import { CellMap } from './CellMap'
import { posKey } from './addr'
import { SheetStore } from './SheetStore'

function sheet(id: string, rows: number): Sheet {
  const cells: Record<string, Cell> = {}
  for (let row = 0; row < rows; row++) for (let col = 0; col < 10; col++) cells[`r${row + 1}:c${col + 1}`] = { v: row * col }
  return { id, name: id, state: 'visible', rowIds: [], colIds: [], cells, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
}

function store(): SheetStore {
  const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet('s1', 2000), sheet('s2', 50)], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
  return new SheetStore(model, { locale: 'en', writable: true, onChange: () => undefined, spawn: null })
}

function cellsOf(target: SheetStore, id: string): CellMap<Cell> {
  const cells = target.state.data.get(id)?.cells
  if (!(cells instanceof CellMap)) throw new Error('cells are not structural')
  return cells
}

describe('SheetStore structural sharing', () => {
  test('an edit leaves the other sheet and the untouched rows of its own sheet shared', () => {
    const target = store()
    const otherBefore = target.state.data.get('s2')
    const cellsBefore = cellsOf(target, 's1')
    target.commit(new Map([[posKey(1000, 3), { v: 'changed' }]]))
    expect(target.state.data.get('s2')).toBe(otherBefore)
    const cellsAfter = cellsOf(target, 's1')
    expect(cellsAfter).not.toBe(cellsBefore)
    expect(cellsAfter.get(posKey(1000, 3))).toEqual({ v: 'changed' })
    expect(cellsAfter.sharesBlockWith(cellsBefore, posKey(0, 0))).toBe(true)
    expect(cellsAfter.sharesBlockWith(cellsBefore, posKey(1999, 9))).toBe(true)
    expect(cellsAfter.sharesBlockWith(cellsBefore, posKey(1000, 0))).toBe(false)
    expect(cellsAfter.get(posKey(7, 7))).toBe(cellsBefore.get(posKey(7, 7)))
  })

  test('undo restores the value and still shares the untouched rows', () => {
    const target = store()
    const original = cellsOf(target, 's1')
    target.commit(new Map([[posKey(10, 1), { v: 'x' }]]))
    target.undo()
    expect(cellsOf(target, 's1').get(posKey(10, 1))).toEqual({ v: 10 })
    expect(cellsOf(target, 's1').sharesBlockWith(original, posKey(1500, 0))).toBe(true)
  })

  test('computed values of untouched rows are shared between batches from the calculation', () => {
    let deliver: (message: FromWorker) => void = () => undefined
    const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet('s1', 2000)], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
    const target = new SheetStore(model, { locale: 'en', writable: true, onChange: () => undefined, spawn: (onMessage) => { deliver = onMessage; return { post: () => undefined, close: () => undefined } } })
    deliver({ t: 'values', sheet: 0, cells: [[0, 0, 'n', 5], [1500, 0, 'n', 6]] })
    const first = target.state.computed.get('s1')
    deliver({ t: 'values', sheet: 0, cells: [[0, 0, 'n', 7]] })
    const second = target.state.computed.get('s1')
    if (!(first instanceof CellMap) || !(second instanceof CellMap)) throw new Error('computed is not structural')
    expect(second.get(posKey(0, 0))).toBe(7)
    expect(second.get(posKey(1500, 0))).toBe(6)
    expect(second.sharesBlockWith(first, posKey(1500, 0))).toBe(true)
    expect(second.sharesBlockWith(first, posKey(0, 0))).toBe(false)
  })

  test('a change that changes nothing keeps the data identity', () => {
    const target = store()
    const before = target.state.data
    expect(target.commit(new Map([[posKey(3, 3), { v: 9 }]]))).toBe(false)
    expect(target.state.data).toBe(before)
  })
})
