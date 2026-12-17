import type { Cell, Sheet, SpreadsheetModel, SpreadsheetPatch } from '@/types/api'

export type SheetsModel = SpreadsheetModel & { kind: 'spreadsheet' }
export type SheetsChange = SpreadsheetPatch
export type SheetCells = Record<string, Cell | null>

export function cellKey(row: number, column: number): string {
  return `r${row + 1}:c${column + 1}`
}

export function sheetChange(id: string, cells: SheetCells): SheetsChange {
  return {
    styles: [], definedNames: null, activeSheet: null, sheetOrder: null, addedSheets: [], removedSheets: [],
    sheets: [{ id, name: null, state: null, tabColor: null, rowIds: null, colIds: null, cells, rows: {}, cols: {}, merges: null, frozen: null, autoFilter: null, conditionalFormats: null, charts: null, dataValidations: null }],
  }
}

function mergeSheetPatch(earlier: SheetsChange['sheets'][number], later: SheetsChange['sheets'][number]): SheetsChange['sheets'][number] {
  const defined = Object.fromEntries(Object.entries(later).filter(([, value]) => value !== null))
  return { ...earlier, ...defined, cells: { ...earlier.cells, ...later.cells }, rows: { ...earlier.rows, ...later.rows }, cols: { ...earlier.cols, ...later.cols } }
}

function dropPatches(sheets: SheetsChange['sheets'], ids: ReadonlySet<string>): SheetsChange['sheets'] {
  return sheets.filter((sheet) => !ids.has(sheet.id))
}

export function mergeSheetsChange(earlier: SheetsChange, later: SheetsChange): SheetsChange {
  const added = new Map(earlier.addedSheets.map((sheet) => [sheet.id, sheet]))
  const removed = new Set(earlier.removedSheets)
  const readded = new Set(later.addedSheets.map((sheet) => sheet.id))
  const gone = new Set(later.removedSheets)
  for (const id of gone) {
    if (added.delete(id) && removed.has(id)) continue
    if (!earlier.addedSheets.some((sheet) => sheet.id === id)) removed.add(id)
  }
  for (const sheet of later.addedSheets) added.set(sheet.id, sheet)
  let sheets = dropPatches(earlier.sheets, new Set([...gone, ...readded]))
  for (const next of dropPatches(later.sheets, gone)) {
    const index = sheets.findIndex((sheet) => sheet.id === next.id)
    const current = sheets[index]
    if (current === undefined) sheets = [...sheets, next]
    else sheets = sheets.with(index, mergeSheetPatch(current, next))
  }
  return {
    styles: [...earlier.styles, ...later.styles],
    definedNames: later.definedNames ?? earlier.definedNames,
    activeSheet: later.activeSheet ?? earlier.activeSheet,
    sheetOrder: later.sheetOrder ?? earlier.sheetOrder,
    addedSheets: [...added.values()],
    removedSheets: [...removed],
    sheets,
  }
}

export function applyCells(sheet: Sheet, cells: SheetCells): Sheet {
  const next = { ...sheet.cells }
  for (const [key, cell] of Object.entries(cells)) {
    if (cell === null) delete next[key]
    else next[key] = cell
  }
  return { ...sheet, cells: next }
}

type SheetPatchBody = SheetsChange['sheets'][number]

export function emptyPatch(id: string): SheetPatchBody {
  return { id, name: null, state: null, tabColor: null, rowIds: null, colIds: null, cells: {}, rows: {}, cols: {}, merges: null, frozen: null, autoFilter: null, conditionalFormats: null, charts: null, dataValidations: null }
}

export function emptyChange(): SheetsChange {
  return { styles: [], definedNames: null, activeSheet: null, sheetOrder: null, addedSheets: [], removedSheets: [], sheets: [] }
}

export function patchOf(body: SheetPatchBody): SheetsChange {
  return { ...emptyChange(), sheets: [body] }
}
