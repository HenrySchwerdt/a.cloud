import { describe, expect, test } from 'vitest'
import type { Cell, Sheet } from '@/types/api'
import type { SheetsChange, SheetsModel } from '../model'
import { chartData, insertChart, removeChart } from './charts'
import { addRule, conditionalStyle, removeRule } from './conditional'
import { conditionHolds, setColumnFilter, toggleFilter } from './filter'
import { single } from './selection'
import { SheetStore } from './SheetStore'

function book(): { store: SheetStore; changes: SheetsChange[] } {
  const rows = [['Name', 'Qty'], ['apple', 3], ['pear', 8], ['apple', 5], ['fig', 1]]
  const cells: Record<string, Cell> = {}
  rows.forEach((row, r) => row.forEach((value, c) => { cells[`r${r + 1}:c${c + 1}`] = { v: value } }))
  const sheet: Sheet = { id: 's1', name: 'Data', state: 'visible', rowIds: [], colIds: [], cells, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
  const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
  const changes: SheetsChange[] = []
  const store = new SheetStore(model, { locale: 'en', writable: true, onChange: (change) => changes.push(change), spawn: null })
  store.setSelection(single({ row: 1, col: 0 }))
  return { store, changes }
}

const hidden = (store: SheetStore) => [0, 1, 2, 3, 4].filter((row) => store.sheet().rows.size(row) === 0)

describe('column filter', () => {
  test('creating a filter finds the data region; value and condition filters hide rows and undo restores them', () => {
    const { store, changes } = book()
    toggleFilter(store)
    expect(store.sheet().autoFilter).toEqual({ range: 'A1:B5', columns: [] })
    expect(changes.at(-1)?.sheets[0]?.autoFilter).toEqual({ filter: { range: 'A1:B5', columns: [] } })
    setColumnFilter(store, 0, { col: 0, values: ['apple'], all: false })
    expect(hidden(store)).toEqual([2, 4])
    expect(changes.at(-1)?.sheets[0]?.rows['r3']?.hidden).toBe(true)
    setColumnFilter(store, 1, { col: 1, conditions: [{ op: 'greaterThan', value: '3' }], all: false })
    expect(hidden(store)).toEqual([1, 2, 4])
    store.undo()
    expect(hidden(store)).toEqual([2, 4])
    toggleFilter(store)
    expect(store.sheet().autoFilter).toBeNull()
    expect(hidden(store)).toEqual([])
  })

  test('conditions compare numbers as numbers and text without case', () => {
    expect(conditionHolds({ op: 'greaterThan', value: '9' }, '10', 10)).toBe(true)
    expect(conditionHolds({ op: 'contains', value: 'APP' }, 'apple', 'apple')).toBe(true)
    expect(conditionHolds({ op: 'notEqual', value: '3,5' }, '3.5', 3.5)).toBe(false)
    expect(conditionHolds({ op: 'beginsWith', value: 'fi' }, 'fig', 'fig')).toBe(true)
  })
})

describe('conditional formatting', () => {
  const red = { fill: '#f4c7c3', color: '#a50e0e' }

  test('cell rules, text rules and duplicates colour the right cells and are sent as formats', () => {
    const { store, changes } = book()
    addRule(store, 'B2:B5', { kind: 'cellIs', operator: 'between', formulas: ['3', '5'], style: red })
    addRule(store, 'A2:A5', { kind: 'duplicateValues', style: red })
    addRule(store, 'A2:A5', { kind: 'containsText', text: 'FI', style: { color: '#0000ff' } })
    const data = store.sheet()
    expect(conditionalStyle(store, data, 1, 1)).toEqual(red)
    expect(conditionalStyle(store, data, 2, 1)).toBeNull()
    expect(conditionalStyle(store, data, 3, 1)).toEqual(red)
    expect(conditionalStyle(store, data, 1, 0)).toEqual(red)
    expect(conditionalStyle(store, data, 2, 0)).toBeNull()
    expect(conditionalStyle(store, data, 4, 0)).toEqual({ color: '#0000ff' })
    expect(changes.at(-1)?.sheets[0]?.conditionalFormats?.map((format) => format.range)).toEqual(['B2:B5', 'A2:A5'])
    removeRule(store, 1, 0)
    expect(conditionalStyle(store, store.sheet(), 1, 0)).toBeNull()
    store.undo()
    expect(conditionalStyle(store, store.sheet(), 1, 0)).toEqual(red)
  })
})

describe('charts', () => {
  test('a chart is built from the region, reads its values, and delete and undo work', () => {
    const { store, changes } = book()
    expect(insertChart(store, 'bar')).toBe(true)
    const chart = store.sheet().charts[0]
    if (!chart) throw new Error('no chart')
    expect(chart.categories).toBe('Data!$A$2:$A$5')
    expect(chart.series).toEqual([{ name: 'Qty', values: 'Data!$B$2:$B$5' }])
    expect(chartData(store, chart)).toEqual({ categories: ['apple', 'pear', 'apple', 'fig'], series: [{ name: 'Qty', values: [3, 8, 5, 1] }] })
    expect(changes.at(-1)?.sheets[0]?.charts).toHaveLength(1)
    removeChart(store, chart.id)
    expect(store.sheet().charts).toHaveLength(0)
    store.undo()
    expect(store.sheet().charts).toHaveLength(1)
  })
})
