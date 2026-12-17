import { posKey, type Range } from './addr'
import { clampRange, lastRange, single, wholeColumns, wholeRows } from './selection'
import { patchOf, emptyPatch } from '../model'
import { idOfCol, idOfRow, type SheetData } from './sheetData'
import type { SheetStore } from './SheetStore'
import { adjustCells, type StructureOp } from './structure'
import { adjustChartRefs } from './structureRanges'
import { transformSheet } from './transform'

let counter = 0
const fresh = (prefix: string) => `${prefix}n${Date.now().toString(36)}${(counter++).toString(36)}`

function referencesTarget(data: SheetData, target: string): boolean {
  const mentions = (text: string | undefined) => text !== undefined && (text.includes(`${target}!`) || text.includes(`'${target}'!`))
  return [...data.cells.values()].some((cell) => mentions(cell.f)) || data.charts.some((chart) => mentions(chart.categories) || chart.series.some((series) => mentions(series.values)))
}

export function runStructure(store: SheetStore, op: StructureOp) {
  const { sheets, activeId, data } = store.state
  const target = sheets.find((sheet) => sheet.id === activeId)?.name ?? ''
  const next = new Map<string, SheetData>()
  for (const sheet of sheets) {
    const current = data.get(sheet.id)
    if (!current) continue
    if (sheet.id === activeId) next.set(sheet.id, transformSheet(current, sheet.name, op, fresh))
    else if (referencesTarget(current, target)) next.set(sheet.id, { ...current, cells: adjustCells(current.cells, sheet.name, target, op, false), charts: current.charts.map((chart) => adjustChartRefs(chart, sheet.name, target, op)) })
  }
  store.replaceSheets(next)
}

export function selectedCount(store: SheetStore, axis: 'row' | 'col'): { first: number; last: number; count: number } {
  const range = lastRange(store.state.selection)
  const first = axis === 'row' ? range.top : range.left
  const last = axis === 'row' ? range.bottom : range.right
  const limit = axis === 'row' ? store.sheet().rowCount - 1 : store.sheet().colCount - 1
  const clamped = Math.min(last, limit)
  return { first, last: clamped, count: clamped - first + 1 }
}

export function insertAxis(store: SheetStore, axis: 'row' | 'col', where: 'before' | 'after') {
  const { first, last, count } = selectedCount(store, axis)
  runStructure(store, { axis, kind: 'insert', at: where === 'before' ? first : last + 1, count })
}

export function deleteAxis(store: SheetStore, axis: 'row' | 'col') {
  const { first, count } = selectedCount(store, axis)
  runStructure(store, { axis, kind: 'delete', at: first, count })
  store.setSelection(single({ row: axis === 'row' ? first : store.state.selection.active.row, col: axis === 'col' ? first : store.state.selection.active.col }))
}

function restoredSize(axis: 'row' | 'col', info: { height?: number; width?: number }, base: number): number {
  if (axis === 'row') return info.height === undefined ? base : Math.round(info.height * 96 / 72)
  return info.width === undefined ? base : Math.round(info.width * 7 + 5)
}

export function setHidden(store: SheetStore, axis: 'row' | 'col', first: number, last: number, hidden: boolean) {
  const data = store.sheet()
  const patch = emptyPatch(store.state.activeId)
  let sizes = axis === 'row' ? data.rows : data.cols
  const infos: Record<string, { height?: number; width?: number; hidden?: boolean; s?: number }> = { ...(axis === 'row' ? data.rowInfo : data.colInfo) }
  for (let index = first; index <= last; index++) {
    const id = axis === 'row' ? idOfRow(data, index) : idOfCol(data, index)
    const info = { ...infos[id] }
    if (hidden) info.hidden = true
    else delete info.hidden
    infos[id] = info
    sizes = sizes.with(index, hidden ? 0 : restoredSize(axis, info, sizes.base))
    if (axis === 'row') patch.rows[id] = info
    else patch.cols[id] = info
  }
  const next = axis === 'row' ? { ...data, rows: sizes, rowInfo: infos } : { ...data, cols: sizes, colInfo: infos }
  store.updateData(next, false)
  store.emitPatch(patchOf(patch))
}

export function hiddenInSelection(store: SheetStore, axis: 'row' | 'col'): boolean {
  const { first, last } = selectedCount(store, axis)
  const data = store.sheet()
  for (let index = Math.max(0, first - 1); index <= last + 1; index++) if ((axis === 'row' ? data.rows : data.cols).size(index) === 0) return true
  return false
}

export function setFrozen(store: SheetStore, rows: number, cols: number) {
  const data = store.sheet()
  store.replaceSheets(new Map([[data.id, { ...data, frozen: { rows, cols } }]]))
}

export function mergeSelection(store: SheetStore, mode: 'all' | 'horizontal' | 'vertical') {
  const range = clampRange(lastRange(store.state.selection), { rows: store.sheet().rowCount, cols: store.sheet().colCount })
  if (wholeColumns(range) || wholeRows(range)) return
  const data = store.sheet()
  const pieces: Range[] = []
  if (mode === 'all') pieces.push(range)
  else if (mode === 'horizontal') for (let r = range.top; r <= range.bottom; r++) pieces.push({ ...range, top: r, bottom: r })
  else for (let c = range.left; c <= range.right; c++) pieces.push({ ...range, left: c, right: c })
  const usable = pieces.filter((piece) => piece.top !== piece.bottom || piece.left !== piece.right)
  if (!usable.length) return
  const cells = new Map(data.cells)
  for (const piece of usable) for (let r = piece.top; r <= piece.bottom; r++) for (let c = piece.left; c <= piece.right; c++) {
    if (r === piece.top && c === piece.left) continue
    const cell = cells.get(posKey(r, c))
    if (!cell) continue
    if (cell.s === undefined) cells.delete(posKey(r, c))
    else cells.set(posKey(r, c), { s: cell.s })
  }
  const kept = data.merges.filter((merge) => !usable.some((piece) => overlaps(merge, piece)))
  store.replaceSheets(new Map([[data.id, { ...data, cells, merges: [...kept, ...usable] }]]))
}

export function unmergeSelection(store: SheetStore) {
  const range = lastRange(store.state.selection)
  const data = store.sheet()
  const merges = data.merges.filter((merge) => !overlaps(merge, range))
  if (merges.length === data.merges.length) return
  store.replaceSheets(new Map([[data.id, { ...data, merges }]]))
}

function overlaps(a: Range, b: Range): boolean {
  return a.top <= b.bottom && b.top <= a.bottom && a.left <= b.right && b.left <= a.right
}

export function mergedAt(data: SheetData, row: number, col: number) {
  return data.merges.find((merge) => row >= merge.top && row <= merge.bottom && col >= merge.left && col <= merge.right) ?? null
}

