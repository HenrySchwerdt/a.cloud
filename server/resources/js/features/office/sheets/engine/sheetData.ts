import type { AutoFilter, Cell, Chart, ColInfo, ConditionalFormat, DataValidation, RowInfo, Sheet } from '@/types/api'
import { keyCol, keyRow, posKey } from './addr'
import { Axis } from './axis'
import { CellMap } from './CellMap'

const DEFAULT_ID = /^([rc])(\d+)$/

function idAt(ids: readonly string[], index: number, prefix: 'r' | 'c'): string {
  return ids[index] ?? `${prefix}${index + 1}`
}

function indexMap(ids: readonly string[]): Map<string, number> {
  return new Map(ids.map((id, index) => [id, index]))
}

function indexOf(map: ReadonlyMap<string, number>, ids: readonly string[], id: string, prefix: 'r' | 'c'): number | null {
  const known = map.get(id)
  if (known !== undefined) return known
  const match = DEFAULT_ID.exec(id)
  if (!match || match[1] !== prefix) return null
  const index = Number(match[2]) - 1
  return index >= ids.length ? index : null
}

export type SheetData = {
  id: string
  cells: ReadonlyMap<number, Cell>
  rowIds: readonly string[]
  colIds: readonly string[]
  rows: Axis
  cols: Axis
  rowInfo: Readonly<Record<string, RowInfo>>
  colInfo: Readonly<Record<string, ColInfo>>
  rowCount: number
  colCount: number
  merges: readonly { top: number; left: number; bottom: number; right: number }[]
  frozen: { rows: number; cols: number }
  autoFilter: AutoFilter | null
  conditionalFormats: readonly ConditionalFormat[]
  charts: readonly Chart[]
  dataValidations: readonly DataValidation[]
}

export const DEFAULT_ROW_HEIGHT = 21
export const DEFAULT_COL_WIDTH = 100
export const MIN_ROWS = 1000
export const MIN_COLS = 26

function charsToPixels(width: number | undefined): number {
  return width === undefined ? DEFAULT_COL_WIDTH : Math.round(width * 7 + 5)
}

function baseRowHeight(points: number): number {
  return points > 0 && Math.abs(points - 15) > 0.01 ? Math.round(points * 96 / 72) : DEFAULT_ROW_HEIGHT
}

function baseColWidth(chars: number): number {
  return chars > 0 && Math.abs(chars - 8.43) > 0.05 && Math.abs(chars - 8) > 0.05 ? charsToPixels(chars) : DEFAULT_COL_WIDTH
}

export function loadSheet(sheet: Sheet): SheetData {
  const rowMap = indexMap(sheet.rowIds)
  const colMap = indexMap(sheet.colIds)
  const loaded = new Map<number, Cell>()
  let maxRow = 0
  let maxCol = 0
  for (const [key, cell] of Object.entries(sheet.cells)) {
    const split = key.indexOf(':')
    const row = indexOf(rowMap, sheet.rowIds, key.slice(0, split), 'r')
    const col = indexOf(colMap, sheet.colIds, key.slice(split + 1), 'c')
    if (row === null || col === null) continue
    loaded.set(posKey(row, col), cell)
    maxRow = Math.max(maxRow, row + 1)
    maxCol = Math.max(maxCol, col + 1)
  }
  const heights = new Map<number, number>()
  for (const [id, info] of Object.entries(sheet.rows)) {
    const index = indexOf(rowMap, sheet.rowIds, id, 'r')
    if (index !== null && (info.height !== undefined || info.hidden)) heights.set(index, info.hidden ? 0 : Math.round((info.height ?? 15) * 96 / 72))
  }
  const widths = new Map<number, number>()
  for (const [id, info] of Object.entries(sheet.cols)) {
    const index = indexOf(colMap, sheet.colIds, id, 'c')
    if (index !== null && (info.width !== undefined || info.hidden)) widths.set(index, info.hidden ? 0 : charsToPixels(info.width))
  }
  const merges = sheet.merges.flatMap((merge) => {
    const top = indexOf(rowMap, sheet.rowIds, merge.from.row, 'r')
    const bottom = indexOf(rowMap, sheet.rowIds, merge.to.row, 'r')
    const left = indexOf(colMap, sheet.colIds, merge.from.col, 'c')
    const right = indexOf(colMap, sheet.colIds, merge.to.col, 'c')
    return top === null || bottom === null || left === null || right === null ? [] : [{ top, bottom, left, right }]
  })
  return {
    id: sheet.id,
    cells: CellMap.from(loaded),
    rowIds: sheet.rowIds,
    colIds: sheet.colIds,
    rowInfo: sheet.rows,
    colInfo: sheet.cols,
    rows: new Axis(baseRowHeight(sheet.defaultRowHeight), heights),
    cols: new Axis(baseColWidth(sheet.defaultColWidth), widths),
    rowCount: Math.max(MIN_ROWS, maxRow + 100),
    colCount: Math.max(MIN_COLS, maxCol + 5),
    merges,
    frozen: sheet.frozen,
    autoFilter: sheet.autoFilter ?? null,
    conditionalFormats: sheet.conditionalFormats ?? [],
    charts: sheet.charts ?? [],
    dataValidations: sheet.dataValidations ?? [],
  }
}

export function idOfRow(data: SheetData, row: number): string {
  return idAt(data.rowIds, row, 'r')
}

export function idOfCol(data: SheetData, col: number): string {
  return idAt(data.colIds, col, 'c')
}

export function wireKey(data: SheetData, row: number, col: number): string {
  return `${idAt(data.rowIds, row, 'r')}:${idAt(data.colIds, col, 'c')}`
}

function asCellMap(cells: ReadonlyMap<number, Cell>): CellMap<Cell> {
  return cells instanceof CellMap ? cells : CellMap.from(cells)
}

export function setCells(data: SheetData, changes: ReadonlyMap<number, Cell | null>): SheetData {
  let rowCount = data.rowCount
  let colCount = data.colCount
  for (const [key, cell] of changes) {
    if (cell === null) continue
    rowCount = Math.max(rowCount, keyRow(key) + 2)
    colCount = Math.max(colCount, keyCol(key) + 2)
  }
  return { ...data, cells: asCellMap(data.cells).with(changes), rowCount, colCount }
}

export function usedBounds(data: SheetData): { rows: number; cols: number } {
  let rows = 0
  let cols = 0
  for (const key of data.cells.keys()) {
    rows = Math.max(rows, keyRow(key) + 1)
    cols = Math.max(cols, keyCol(key) + 1)
  }
  return { rows, cols }
}
