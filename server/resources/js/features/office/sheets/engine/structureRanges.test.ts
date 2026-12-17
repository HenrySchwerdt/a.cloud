import { describe, expect, test } from 'vitest'
import type { Cell, Sheet } from '@/types/api'
import type { SheetsChange, SheetsModel } from '../model'
import { insertChart } from './charts'
import { addRule } from './conditional'
import { setColumnFilter, toggleFilter } from './filter'
import { selectRows, single } from './selection'
import { SheetStore } from './SheetStore'
import { deleteAxis, insertAxis, mergeSelection, setFrozen } from './structureOps'
import { setValidations } from './validation'

function book(): { store: SheetStore; changes: SheetsChange[] } {
  const rows = [['Name', 'Qty', 'Tag'], ['apple', 3, 'a'], ['pear', 8, 'b'], ['apple', 5, 'c'], ['fig', 1, 'd']]
  const cells: Record<string, Cell> = {}
  rows.forEach((row, r) => row.forEach((value, c) => { cells[`r${r + 3}:c${c + 2}`] = { v: value } }))
  const sheet: Sheet = { id: 's1', name: 'Data', state: 'visible', rowIds: [], colIds: [], cells, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
  const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
  const changes: SheetsChange[] = []
  const store = new SheetStore(model, { locale: 'en', writable: true, onChange: (change) => changes.push(change), spawn: null })
  return { store, changes }
}

function selectRow(store: SheetStore, row: number) {
  store.setSelection(selectRows(row, row, false, store.state.selection))
}

describe('ranges follow inserted and deleted rows and columns', () => {
  test('a filter, its column criteria, conditional formats and validations move with the data and undo restores them', () => {
    const { store, changes } = book()
    store.setSelection(single({ row: 3, col: 1 }))
    toggleFilter(store)
    setColumnFilter(store, 1, { col: 1, conditions: [{ op: 'greaterThan', value: '2' }], all: false })
    addRule(store, 'C4:C7', { kind: 'cellIs', operator: 'greaterThan', formulas: ['4'], style: { fill: '#f4c7c3' } })
    setValidations(store, [{ range: 'D4:D7', kind: 'list', formulas: ['"a,b"'], allowBlank: true }])
    expect(store.sheet().autoFilter?.range).toBe('B3:D7')
    selectRow(store, 0)
    insertAxis(store, 'row', 'before')
    expect(store.sheet().autoFilter?.range).toBe('B4:D8')
    expect(store.sheet().conditionalFormats[0]?.range).toBe('C5:C8')
    expect(store.sheet().dataValidations[0]?.range).toBe('D5:D8')
    expect(changes.at(-1)?.sheets[0]?.autoFilter?.filter?.range).toBe('B4:D8')
    expect(changes.at(-1)?.sheets[0]?.dataValidations?.[0]?.range).toBe('D5:D8')
    store.undo()
    expect(store.sheet().autoFilter?.range).toBe('B3:D7')
    expect(store.sheet().conditionalFormats[0]?.range).toBe('C4:C7')
    store.redo()
    selectRow(store, 5)
    deleteAxis(store, 'row')
    expect(store.sheet().autoFilter?.range).toBe('B4:D7')
    expect(store.sheet().conditionalFormats[0]?.range).toBe('C5:C7')
  })

  test('deleting a column inside a filter keeps the criteria on the columns that remain', () => {
    const { store } = book()
    store.setSelection(single({ row: 3, col: 1 }))
    toggleFilter(store)
    setColumnFilter(store, 2, { col: 2, values: ['3'], all: false })
    store.setSelection(single({ row: 3, col: 1 }))
    insertAxis(store, 'col', 'before')
    expect(store.sheet().autoFilter?.range).toBe('C3:E7')
    expect(store.sheet().autoFilter?.columns[0]?.col).toBe(2)
    store.setSelection(single({ row: 3, col: 2 }))
    deleteAxis(store, 'col')
    expect(store.sheet().autoFilter?.range).toBe('C3:D7')
    expect(store.sheet().autoFilter?.columns[0]?.col).toBe(1)
    store.setSelection(single({ row: 3, col: 3 }))
    deleteAxis(store, 'col')
    expect(store.sheet().autoFilter?.columns).toEqual([])
  })

  test('deleting every row of a range removes the filter and the format', () => {
    const { store } = book()
    store.setSelection(single({ row: 3, col: 1 }))
    toggleFilter(store)
    addRule(store, 'C4:C5', { kind: 'cellIs', operator: 'equal', formulas: ['1'], style: { fill: '#f4c7c3' } })
    store.setSelection(selectRows(3, 4, false, store.state.selection))
    deleteAxis(store, 'row')
    expect(store.sheet().conditionalFormats).toEqual([])
    expect(store.sheet().autoFilter?.range).toBe('B3:D5')
  })

  test('chart anchors and series references, merges and frozen rows follow an inserted row', () => {
    const { store, changes } = book()
    store.setSelection(single({ row: 3, col: 1 }))
    expect(insertChart(store, 'bar')).toBe(true)
    const before = store.sheet().charts[0]
    if (!before) throw new Error('no chart')
    store.setSelection({ ...single({ row: 8, col: 0 }), ranges: [{ top: 8, bottom: 8, left: 0, right: 1 }] })
    mergeSelection(store, 'all')
    setFrozen(store, 4, 0)
    selectRow(store, 1)
    insertAxis(store, 'row', 'before')
    const chart = store.sheet().charts[0]
    expect(chart?.from.row).toBe(before.from.row + 1)
    expect(chart?.to.row).toBe(before.to.row + 1)
    expect(chart?.series[0]?.values).toBe('Data!$C$5:$C$8')
    expect(store.sheet().merges[0]?.top).toBe(9)
    expect(store.sheet().frozen.rows).toBe(5)
    expect(changes.at(-1)?.sheets[0]?.charts?.[0]?.from.row).toBe(before.from.row + 1)
    store.undo()
    expect(store.sheet().charts[0]?.series[0]?.values).toBe('Data!$C$4:$C$7')
    expect(store.sheet().frozen.rows).toBe(4)
  })

  test('deleting rows above a frozen boundary shrinks the frozen rows', () => {
    const { store } = book()
    setFrozen(store, 4, 1)
    selectRow(store, 1)
    deleteAxis(store, 'row')
    expect(store.sheet().frozen).toEqual({ rows: 3, cols: 1 })
  })
})
