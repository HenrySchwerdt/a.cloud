import { describe, expect, test } from 'vitest'
import type { Sheet } from '@/types/api'
import { beginEdit, commitEdit, setEditText } from './editing'
import { gridKeyDown, editKeyDown, type KeyInfo } from './keyboard'
import type { SheetsModel } from '../model'
import { navigate } from './navigation'
import { single } from './selection'
import { SheetStore } from './SheetStore'

function store(): SheetStore {
  const sheet: Sheet = { id: 's1', name: 's1', state: 'visible', rowIds: [], colIds: [], cells: {}, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
  const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
  return new SheetStore(model, { locale: 'en', writable: true, onChange: () => undefined, spawn: null })
}

const key = (name: string, shiftKey = false): KeyInfo => ({ key: name, shiftKey, ctrlKey: false, metaKey: false, altKey: false })

function typeIn(target: SheetStore, text: string, ending: 'Tab' | 'Enter') {
  beginEdit(target, { source: 'cell', mode: 'enter', text: '' })
  setEditText(target, text, text.length, text.length)
  expect(editKeyDown(target, key(ending))).toBe('handled')
}

describe('Enter after Tab', () => {
  test('returns to the column where the Tab run started, one row down', () => {
    const target = store()
    target.setSelection(single({ row: 0, col: 1 }))
    typeIn(target, 'a', 'Tab')
    typeIn(target, 'b', 'Tab')
    typeIn(target, 'c', 'Enter')
    expect(target.state.selection.active).toEqual({ row: 1, col: 1 })
    expect(target.tabStart).toBeNull()
  })

  test('a Tab that skips a cell without typing keeps the starting column', () => {
    const target = store()
    target.setSelection(single({ row: 4, col: 2 }))
    typeIn(target, 'a', 'Tab')
    expect(gridKeyDown(target, key('Tab'))).toBe('handled')
    expect(target.state.selection.active).toEqual({ row: 4, col: 4 })
    typeIn(target, 'b', 'Enter')
    expect(target.state.selection.active).toEqual({ row: 5, col: 2 })
  })

  test('moving with an arrow key or the mouse forgets the Tab run', () => {
    const target = store()
    typeIn(target, 'a', 'Tab')
    navigate(target, 'ArrowRight', { shift: false, mod: false }, 10)
    expect(target.tabStart).toBeNull()
    typeIn(target, 'b', 'Enter')
    expect(target.state.selection.active).toEqual({ row: 1, col: 2 })
  })

  test('without a Tab run Enter simply moves down', () => {
    const target = store()
    target.setSelection(single({ row: 2, col: 3 }))
    typeIn(target, 'x', 'Enter')
    expect(target.state.selection.active).toEqual({ row: 3, col: 3 })
  })

  test('committing an unchanged cell with Tab still counts as a Tab step', () => {
    const target = store()
    target.setSelection(single({ row: 0, col: 0 }))
    beginEdit(target, { source: 'cell', mode: 'edit' })
    commitEdit(target, { key: 'Tab', shift: false })
    typeIn(target, 'q', 'Enter')
    expect(target.state.selection.active).toEqual({ row: 1, col: 0 })
  })
})
