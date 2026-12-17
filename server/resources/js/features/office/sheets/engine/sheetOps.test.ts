import { describe, expect, test } from 'vitest'
import type { Sheet } from '@/types/api'
import { mergeSheetsChange, type SheetsChange, type SheetsModel } from '../model'
import { addSheet, deleteSheet, duplicateSheet, hideSheet, moveSheet, renameSheet, setTabColor, showSheet } from './sheetOps'
import { removeFromFormula, renameInFormula, uniqueName } from './sheetRefs'
import { SheetStore } from './SheetStore'

function sheet(id: string, name: string, cells: Sheet['cells'] = {}): Sheet {
  return { id, name, state: 'visible', rowIds: [], colIds: [], cells, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
}

function setup() {
  const changes: SheetsChange[] = []
  const model: SheetsModel = {
    kind: 'spreadsheet', styles: [], activeSheet: 's1', date1904: false,
    definedNames: [{ name: 'Total', ref: 'Data!$A$1', sheet: null }],
    sheets: [sheet('s1', 'Data', { 'r1:c1': { v: 4 } }), sheet('s2', 'Report', { 'r1:c1': { f: 'Data!A1*2', v: 8 } }), sheet('s3', 'Notes')],
  }
  const store = new SheetStore(model, { locale: 'en', writable: true, onChange: (change) => changes.push(change), spawn: null })
  return { store, changes }
}

const names = (store: SheetStore) => store.state.sheets.map((entry) => entry.name)

describe('sheet tab operations', () => {
  test('add appends a unique visible sheet, activates it and undo removes it again', () => {
    const { store, changes } = setup()
    const id = addSheet(store, 'Data')
    expect(names(store)).toEqual(['Data', 'Report', 'Notes', 'Data (2)'])
    expect(store.state.activeId).toBe(id)
    expect(changes.at(-1)?.addedSheets.map((entry) => entry.name)).toEqual(['Data (2)'])
    expect(changes.at(-1)?.sheetOrder).toHaveLength(4)
    store.undo()
    expect(names(store)).toEqual(['Data', 'Report', 'Notes'])
    expect(changes.at(-1)?.removedSheets).toEqual([id])
    store.redo()
    expect(names(store)).toHaveLength(4)
  })

  test('rename updates formulas and defined names, refuses bad names and undoes', () => {
    const { store, changes } = setup()
    expect(renameSheet(store, 's2', 'data')).toBe('taken')
    expect(renameSheet(store, 's2', 'a/b')).toBe('characters')
    expect(renameSheet(store, 's2', '')).toBe('empty')
    expect(renameSheet(store, 's1', 'My Data')).toBeNull()
    expect(store.cellAt(0, 0, 's2')?.f).toBe("'My Data'!A1*2")
    expect(store.definedNames[0]?.ref).toBe("'My Data'!$A$1")
    const change = changes.at(-1)
    expect(change?.sheets.find((entry) => entry.id === 's1')?.name).toBe('My Data')
    expect(change?.sheets.find((entry) => entry.id === 's2')?.cells['r1:c1']?.f).toBe("'My Data'!A1*2")
    store.undo()
    expect(names(store)[0]).toBe('Data')
    expect(store.cellAt(0, 0, 's2')?.f).toBe('Data!A1*2')
    expect(store.definedNames[0]?.ref).toBe('Data!$A$1')
  })

  test('delete asks for another visible sheet, breaks references and undoes with content', () => {
    const { store } = setup()
    deleteSheet(store, 's1')
    expect(names(store)).toEqual(['Report', 'Notes'])
    expect(store.state.activeId).toBe('s2')
    expect(store.cellAt(0, 0, 's2')?.f).toBe('#REF!*2')
    store.undo()
    expect(names(store)).toEqual(['Data', 'Report', 'Notes'])
    expect(store.cellAt(0, 0, 's1')?.v).toBe(4)
    expect(store.cellAt(0, 0, 's2')?.f).toBe('Data!A1*2')
    deleteSheet(store, 's1')
    deleteSheet(store, 's2')
    deleteSheet(store, 's3')
    expect(store.state.sheets).toHaveLength(1)
  })

  test('move, duplicate, colour, hide and unhide are recorded and reversible', () => {
    const { store, changes } = setup()
    moveSheet(store, 's3', 0)
    expect(names(store)).toEqual(['Notes', 'Data', 'Report'])
    expect(changes.at(-1)?.sheetOrder).toEqual(['s3', 's1', 's2'])
    duplicateSheet(store, 's2', 'Copy of {name}')
    expect(names(store)).toEqual(['Notes', 'Data', 'Report', 'Copy of Report'])
    expect(store.state.sheets[3]?.id).not.toBe('s2')
    setTabColor(store, 's1', '#ff0000')
    expect(changes.at(-1)?.sheets[0]?.tabColor).toBe('#ff0000')
    setTabColor(store, 's1', null)
    expect(changes.at(-1)?.sheets[0]?.tabColor).toBe('')
    hideSheet(store, 's1')
    expect(store.state.sheets.find((entry) => entry.id === 's1')?.state).toBe('hidden')
    showSheet(store, 's1')
    expect(store.state.activeId).toBe('s1')
    for (let n = 0; n < 6; n++) store.undo()
    expect(names(store)).toEqual(['Data', 'Report', 'Notes'])
    expect(store.state.canUndo).toBe(false)
  })

  test('the last visible sheet cannot be hidden', () => {
    const { store } = setup()
    hideSheet(store, 's1')
    hideSheet(store, 's2')
    hideSheet(store, 's3')
    expect(store.state.sheets.filter((entry) => entry.state === 'visible').map((entry) => entry.id)).toEqual(['s3'])
  })

  test('merged changes cancel an added then deleted sheet and keep re-added content', () => {
    const { store, changes } = setup()
    const id = addSheet(store, 'Temp')
    renameSheet(store, id ?? '', 'Temp2')
    deleteSheet(store, id ?? '')
    const merged = changes.reduce(mergeSheetsChange)
    expect(merged.addedSheets).toEqual([])
    expect(merged.removedSheets).toEqual([])
    expect(merged.sheets.some((entry) => entry.id === id)).toBe(false)
    deleteSheet(store, 's3')
    store.undo()
    const again = changes.slice(-2).reduce(mergeSheetsChange)
    expect(again.removedSheets).toEqual(['s3'])
    expect(again.addedSheets.map((entry) => entry.id)).toEqual(['s3'])
  })
})

describe('sheet references in formulas', () => {
  test('rename quotes names that need it and leaves other sheets alone', () => {
    expect(renameInFormula('SUM(Data!A1:B2)+Other!A1', 'Data', 'Q1 2026')).toBe("SUM('Q1 2026'!A1:B2)+Other!A1")
    expect(renameInFormula("'My Data'!A1", 'my data', 'Plain')).toBe('Plain!A1')
    expect(renameInFormula('A1+1', 'Data', 'X')).toBe('A1+1')
  })

  test('removal gives #REF! and unique names stay within 31 characters', () => {
    expect(removeFromFormula('Data!A1+Other!B1', 'Data')).toBe('#REF!+Other!B1')
    expect(uniqueName('Sheet', ['sheet'])).toBe('Sheet (2)')
    expect(uniqueName('x'.repeat(40), [])).toHaveLength(31)
  })
})
