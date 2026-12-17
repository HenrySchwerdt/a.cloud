import { describe, expect, test } from 'vitest'
import type { Sheet } from '@/types/api'
import type { SheetsChange, SheetsModel } from '../model'
import { insertChart } from './charts'
import { anchorsFor, placeChart, retitleChart } from './chartEdit'
import { beginEdit, commitEdit, setEditText } from './editing'
import { single } from './selection'
import { SheetStore } from './SheetStore'
import { listItems, setValidations, validationAt } from './validation'

function book() {
  const cells = { 'r1:c1': { v: 'Qty' }, 'r2:c1': { v: 3 }, 'r3:c1': { v: 8 }, 'r1:c3': { v: 'red' }, 'r2:c3': { v: 'green' } }
  const sheet: Sheet = { id: 's1', name: 'Data', state: 'visible', rowIds: [], colIds: [], cells, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
  const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
  const changes: SheetsChange[] = []
  return { store: new SheetStore(model, { locale: 'en', writable: true, onChange: (change) => changes.push(change), spawn: null }), changes }
}

function first(store: SheetStore) {
  const rule = store.sheet().dataValidations[0]
  if (!rule) throw new Error('no rule')
  return rule
}

function firstChart(store: SheetStore) {
  const chart = store.sheet().charts[0]
  if (!chart) throw new Error('no chart')
  return chart
}

function type(store: SheetStore, row: number, text: string) {
  store.setSelection(single({ row, col: 1 }))
  beginEdit(store, { source: 'cell', mode: 'enter', text })
  setEditText(store, text, text.length, text.length)
  commitEdit(store)
}

describe('data validation', () => {
  test('a list rule reads literal items and ranges, rejects other input and accepts listed values', () => {
    const { store, changes } = book()
    setValidations(store, [{ range: 'B1:B5', kind: 'list', formulas: ['"red, green"'], allowBlank: true }])
    expect(changes.at(-1)?.sheets[0]?.dataValidations?.[0]?.range).toBe('B1:B5')
    expect(listItems(store, first(store))).toEqual(['red', 'green'])
    type(store, 0, 'blue')
    expect(store.cellAt(0, 1)).toBeUndefined()
    expect(store.state.notice).toContain('B1')
    type(store, 0, 'green')
    expect(store.cellAt(0, 1)?.v).toBe('green')
    setValidations(store, [{ range: 'B1:B5', kind: 'list', formulas: ['Data!$C$1:$C$2'], allowBlank: false }])
    expect(listItems(store, first(store))).toEqual(['red', 'green'])
    type(store, 1, 'red')
    expect(store.cellAt(1, 1)?.v).toBe('red')
  })

  test('number rules compare numbers, warnings let the value through, undo removes the rule', () => {
    const { store } = book()
    setValidations(store, [{ range: 'B1', kind: 'whole', operator: 'between', formulas: ['1', '10'], allowBlank: true }, { range: 'B2', kind: 'decimal', operator: 'greaterThan', formulas: ['0'], allowBlank: true, errorStyle: 'warning' }])
    type(store, 0, '11')
    expect(store.cellAt(0, 1)).toBeUndefined()
    type(store, 0, '2.5')
    expect(store.cellAt(0, 1)).toBeUndefined()
    type(store, 0, '7')
    expect(store.cellAt(0, 1)?.v).toBe(7)
    type(store, 1, '-4')
    expect(store.cellAt(1, 1)?.v).toBe(-4)
    expect(validationAt(store.sheet(), 0, 1)?.kind).toBe('whole')
    store.undo()
    store.undo()
    store.undo()
    store.undo()
    expect(validationAt(store.sheet(), 0, 1)).toBeNull()
  })
})

describe('chart editing', () => {
  test('moving, resizing and titling a chart are saved as one undo step each', () => {
    const { store, changes } = book()
    store.setSelection(single({ row: 0, col: 0 }))
    expect(insertChart(store, 'bar')).toBe(true)
    const chart = firstChart(store)
    const { rows, cols } = store.sheet()
    const moved = anchorsFor(rows, cols, { left: cols.offset(chart.from.col + 3), top: rows.offset(chart.from.row + 4), right: cols.offset(chart.to.col + 3), bottom: rows.offset(chart.to.row + 4) })
    placeChart(store, chart.id, moved)
    expect(store.sheet().charts[0]?.from).toEqual({ col: chart.from.col + 3, row: chart.from.row + 4 })
    expect(changes.at(-1)?.sheets[0]?.charts?.[0]?.from.row).toBe(chart.from.row + 4)
    const small = anchorsFor(rows, cols, { left: cols.offset(moved.from.col), top: rows.offset(moved.from.row), right: cols.offset(moved.from.col) + 10, bottom: rows.offset(moved.from.row) + 10 })
    expect(small.to.col - small.from.col).toBeGreaterThanOrEqual(2)
    retitleChart(store, chart.id, { title: 'Sales', xTitle: 'Month', yTitle: '' })
    expect(store.sheet().charts[0]).toMatchObject({ title: 'Sales', xTitle: 'Month' })
    expect(store.sheet().charts[0]?.yTitle).toBeUndefined()
    store.undo()
    expect(store.sheet().charts[0]?.title).toBeUndefined()
    store.undo()
    expect(store.sheet().charts[0]?.from).toEqual(chart.from)
  })

  test('Delete removes the selected chart', async () => {
    const { store } = book()
    store.setSelection(single({ row: 0, col: 0 }))
    insertChart(store, 'bar')
    store.set({ selectedChart: firstChart(store).id })
    const { gridKeyDown } = await import('./keyboard')
    gridKeyDown(store, { key: 'Delete', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false })
    expect(store.sheet().charts).toHaveLength(0)
  })
})
