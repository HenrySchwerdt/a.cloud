import type { Cell } from '@/types/api'
import { posKey, type Pos, type Range } from './addr'
import { shiftFormula } from './formula'
import { clampRange, lastRange } from './selection'
import type { SheetStore } from './SheetStore'
import type { Value } from './state'

export function compareValues(a: Value | null, b: Value | null, ascending: boolean): number {
  const blankA = a === null || a === ''
  const blankB = b === null || b === ''
  if (blankA || blankB) return Number(blankA) - Number(blankB)
  const rank = (value: Value) => (typeof value === 'number' ? 0 : typeof value === 'string' ? 1 : typeof value === 'boolean' ? 2 : 3)
  const order = rank(a) - rank(b)
  let result = order
  if (order === 0) {
    if (typeof a === 'number' && typeof b === 'number') result = a - b
    else if (typeof a === 'string' && typeof b === 'string') result = a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })
    else if (typeof a === 'boolean' && typeof b === 'boolean') result = Number(a) - Number(b)
  }
  return ascending ? result : -result
}

export function currentRegion(store: SheetStore, from: Pos): Range {
  const data = store.sheet()
  const range: Range = { top: from.row, bottom: from.row, left: from.col, right: from.col }
  const has = (row: number, col: number) => row >= 0 && col >= 0 && data.cells.has(posKey(row, col)) && store.hasData(row, col)
  let grew = true
  while (grew) {
    grew = false
    const probe = { top: range.top - 1, bottom: range.bottom + 1, left: range.left - 1, right: range.right + 1 }
    const edges: [string, boolean][] = [
      ['top', rowHas(has, probe.top, probe.left, probe.right)],
      ['bottom', rowHas(has, probe.bottom, probe.left, probe.right)],
      ['left', colHas(has, probe.left, probe.top, probe.bottom)],
      ['right', colHas(has, probe.right, probe.top, probe.bottom)],
    ]
    for (const [edge, filled] of edges) {
      if (!filled) continue
      grew = true
      if (edge === 'top') range.top -= 1
      else if (edge === 'bottom') range.bottom += 1
      else if (edge === 'left') range.left -= 1
      else range.right += 1
    }
  }
  return range
}

function rowHas(has: (row: number, col: number) => boolean, row: number, left: number, right: number): boolean {
  for (let c = Math.max(0, left); c <= right; c++) if (has(row, c)) return true
  return false
}

function colHas(has: (row: number, col: number) => boolean, col: number, top: number, bottom: number): boolean {
  for (let r = Math.max(0, top); r <= bottom; r++) if (has(r, col)) return true
  return false
}

function looksLikeHeader(store: SheetStore, range: Range): boolean {
  if (range.bottom === range.top) return false
  let texts = 0
  for (let c = range.left; c <= range.right; c++) if (typeof store.valueAt(range.top, c) === 'string') texts += 1
  if (texts !== range.right - range.left + 1) return false
  for (let c = range.left; c <= range.right; c++) if (typeof store.valueAt(range.top + 1, c) === 'number') return true
  return false
}

export function sortSelection(store: SheetStore, ascending: boolean) {
  const selected = lastRange(store.state.selection)
  const data = store.sheet()
  const single = selected.top === selected.bottom && selected.left === selected.right
  const base = single ? currentRegion(store, store.state.selection.active) : clampRange(selected, { rows: data.rowCount, cols: data.colCount })
  const skip = Math.max(0, data.frozen.rows - base.top) || (looksLikeHeader(store, base) ? 1 : 0)
  const byCol = Math.min(Math.max(store.state.selection.active.col, base.left), base.right)
  sortRange(store, { ...base, top: base.top + skip }, byCol, ascending)
}

export function sortRange(store: SheetStore, range: Range, byCol: number, ascending: boolean) {
  const data = store.sheet()
  if (range.bottom <= range.top) return
  const rows = Array.from({ length: range.bottom - range.top + 1 }, (_, index) => range.top + index)
  const sorted = [...rows].sort((a, b) => compareValues(store.valueAt(a, byCol), store.valueAt(b, byCol), ascending) || a - b)
  const cells = new Map(data.cells)
  for (let c = range.left; c <= range.right; c++) for (const r of rows) cells.delete(posKey(r, c))
  sorted.forEach((source, index) => {
    const target = range.top + index
    for (let c = range.left; c <= range.right; c++) {
      const cell = data.cells.get(posKey(source, c))
      if (!cell) continue
      const moved: Cell = cell.f === undefined ? cell : { ...cell, f: shiftFormula(cell.f, target - source, 0) }
      cells.set(posKey(target, c), moved)
    }
  })
  store.replaceSheets(new Map([[data.id, { ...data, cells }]]))
}
