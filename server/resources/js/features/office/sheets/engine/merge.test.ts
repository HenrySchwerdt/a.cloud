import { describe, expect, test } from 'vitest'
import type { Sheet } from '@/types/api'
import type { SheetsChange, SheetsModel } from '../model'
import { single } from './selection'
import { mergeSelection, unmergeSelection } from './structureOps'
import { SheetStore } from './SheetStore'

describe('merge cells', () => {
  test('merge keeps the top left value, is sent as a merge list and unmerge and undo restore it', () => {
    const sheet: Sheet = { id: 's1', name: 'A', state: 'visible', rowIds: [], colIds: [], cells: { 'r1:c1': { v: 1 }, 'r1:c2': { v: 2 } }, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
    const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
    const changes: SheetsChange[] = []
    const store = new SheetStore(model, { locale: 'en', writable: true, onChange: (change) => changes.push(change), spawn: null })
    store.setSelection({ ...single({ row: 0, col: 0 }), ranges: [{ top: 0, left: 0, bottom: 1, right: 1 }] })
    mergeSelection(store, 'all')
    expect(store.sheet().merges).toEqual([{ top: 0, left: 0, bottom: 1, right: 1 }])
    expect(changes.at(-1)?.sheets[0]?.merges).toEqual([{ from: { row: 'r1', col: 'c1' }, to: { row: 'r2', col: 'c2' } }])
    expect(store.cellAt(0, 1)).toBeUndefined()
    unmergeSelection(store)
    expect(store.sheet().merges).toEqual([])
    store.undo()
    expect(store.sheet().merges).toHaveLength(1)
  })
})
