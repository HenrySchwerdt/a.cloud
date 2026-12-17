import type { Cell, ColInfo, Merge, RowInfo } from '@/types/api'
import { keyCol, keyRow } from './addr'
import { emptyPatch } from '../model'
import { idOfCol, idOfRow, wireKey, type SheetData } from './sheetData'
import type { SheetsChange } from '../model'

type SheetPatch = SheetsChange['sheets'][number]

function wireCells(data: SheetData): Map<string, Cell> {
  const out = new Map<string, Cell>()
  for (const [key, cell] of data.cells) out.set(wireKey(data, keyRow(key), keyCol(key)), cell)
  return out
}

export function wireMerges(data: SheetData): Merge[] {
  return data.merges.map((merge) => ({
    from: { row: idOfRow(data, merge.top), col: idOfCol(data, merge.left) },
    to: { row: idOfRow(data, merge.bottom), col: idOfCol(data, merge.right) },
  }))
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

export function diffSheet(before: SheetData, after: SheetData): SheetPatch {
  const patch = emptyPatch(after.id)
  const old = wireCells(before)
  const next = wireCells(after)
  const cells: Record<string, Cell | null> = {}
  for (const [key, cell] of next) if (JSON.stringify(old.get(key)) !== JSON.stringify(cell)) cells[key] = cell
  for (const key of old.keys()) if (!next.has(key)) cells[key] = null
  patch.cells = cells
  if (!sameList(before.rowIds, after.rowIds)) patch.rowIds = [...after.rowIds]
  if (!sameList(before.colIds, after.colIds)) patch.colIds = [...after.colIds]
  if (JSON.stringify(wireMerges(before)) !== JSON.stringify(wireMerges(after))) patch.merges = wireMerges(after)
  if (JSON.stringify(before.autoFilter) !== JSON.stringify(after.autoFilter)) patch.autoFilter = { filter: after.autoFilter }
  if (JSON.stringify(before.conditionalFormats) !== JSON.stringify(after.conditionalFormats)) patch.conditionalFormats = [...after.conditionalFormats]
  if (JSON.stringify(before.charts) !== JSON.stringify(after.charts)) patch.charts = [...after.charts]
  if (JSON.stringify(before.dataValidations) !== JSON.stringify(after.dataValidations)) patch.dataValidations = [...after.dataValidations]
  if (before.frozen.rows !== after.frozen.rows || before.frozen.cols !== after.frozen.cols) patch.frozen = after.frozen
  const rows: Record<string, RowInfo | null> = {}
  const cols: Record<string, ColInfo | null> = {}
  for (const [id, info] of Object.entries(after.rowInfo)) if (JSON.stringify(before.rowInfo[id]) !== JSON.stringify(info)) rows[id] = info
  for (const [id, info] of Object.entries(after.colInfo)) if (JSON.stringify(before.colInfo[id]) !== JSON.stringify(info)) cols[id] = info
  patch.rows = rows
  patch.cols = cols
  return patch
}

export function isEmptyPatch(patch: SheetPatch): boolean {
  return !Object.keys(patch.cells).length && !patch.rowIds && !patch.colIds && !patch.merges && !patch.frozen && !patch.autoFilter && !patch.conditionalFormats && !patch.charts && !patch.dataValidations && !Object.keys(patch.rows).length && !Object.keys(patch.cols).length
}
