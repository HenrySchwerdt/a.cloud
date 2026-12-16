import { describe, expect, test } from 'vitest'
import type { Sheet } from '@/types/api'
import { fontOf } from '../grid/paintCells'
import type { SheetsModel } from '../model'
import { posKey } from './addr'
import { activeStyle, applyStyle, styleAt } from './formatOps'
import { single } from './selection'
import { SheetStore } from './SheetStore'
import { BLANK_STYLE, mergeStyle, styleKey } from './styles'

function store(): SheetStore {
  const sheet: Sheet = { id: 's1', name: 's1', state: 'visible', rowIds: [], colIds: [], cells: { 'r1:c1': { v: 'a' }, 'r2:c1': { v: 'b' } }, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
  const model: SheetsModel = { kind: 'spreadsheet', sheets: [sheet], styles: [], definedNames: [], activeSheet: 's1', date1904: false }
  return new SheetStore(model, { locale: 'en', writable: true, onChange: () => undefined, spawn: null })
}

describe('cell styles', () => {
  test('styles that differ only inside the font have different keys', () => {
    const bold = mergeStyle(undefined, { font: { bold: true } })
    const italic = mergeStyle(undefined, { font: { italic: true } })
    const red = mergeStyle(undefined, { font: { color: '#ff0000' } })
    expect(new Set([styleKey(bold), styleKey(italic), styleKey(red)]).size).toBe(3)
  })

  test('the key does not depend on the order of the properties', () => {
    expect(styleKey({ numFmt: null, font: { bold: true, italic: true }, fill: null, border: null, align: null })).toBe(styleKey({ align: null, border: null, fill: null, font: { italic: true, bold: true }, numFmt: null }))
  })

  test('bold set after italic is stored, read back and painted as bold', () => {
    const target = store()
    applyStyle(target, { font: { italic: true } })
    expect(fontOf(styleAt(target, 0, 0))).not.toContain('bold')
    applyStyle(target, { font: { bold: true } })
    const style = styleAt(target, 0, 0)
    expect(style?.font).toEqual({ italic: true, bold: true })
    expect(fontOf(style)).toBe('italic bold 13.333333333333332px Arial, "Liberation Sans", Arimo, Helvetica, sans-serif')
  })

  test('bold on another cell does not take over the style of an earlier italic cell', () => {
    const target = store()
    applyStyle(target, { font: { italic: true } })
    target.setSelection(single({ row: 1, col: 0 }))
    applyStyle(target, { font: { bold: true } })
    expect(target.cellAt(1, 0)?.s).not.toBe(target.cellAt(0, 0)?.s)
    expect(activeStyle(target).font).toEqual({ bold: true })
    expect(fontOf(styleAt(target, 1, 0))).toMatch(/^bold /)
    expect(target.state.data.get('s1')?.cells.get(posKey(0, 0))?.s).toBe(target.cellAt(0, 0)?.s)
  })

  test('patches merge and null removes', () => {
    const style = mergeStyle(mergeStyle(BLANK_STYLE, { font: { bold: true, size: 12 } }), { font: { bold: null }, fill: '#ffff00' })
    expect(style.font).toEqual({ size: 12 })
    expect(style.fill).toBe('#ffff00')
  })
})
