import { columnLabel, MAX_COLUMNS, MAX_ROWS, normalizeRange, rangeLabel, type Pos } from './addr'
import { click, edge, extendTo, lastRange, selectAll, selectColumns, selectRows, single, step, stepInside, type Direction, type Selection } from './selection'
import type { SheetStore } from './SheetStore'
import { usedBounds } from './sheetData'

export type Mods = { shift: boolean; mod: boolean }

function dims(store: SheetStore) {
  const data = store.sheet()
  return { rows: data.rowCount, cols: data.colCount }
}

export function clickCell(store: SheetStore, pos: Pos, mods: { shift: boolean; additive: boolean }) {
  const selection = store.state.selection
  if (mods.shift) store.setSelection(extendTo(selection, pos))
  else store.setSelection(click(pos, mods.additive, selection))
}

export function dragTo(store: SheetStore, pos: Pos) {
  store.setSelection(extendTo(store.state.selection, pos))
}

export function clickRowHeader(store: SheetStore, row: number, mods: { shift: boolean; additive: boolean }, from?: number) {
  const { selection } = store.state
  const first = from ?? (mods.shift ? selection.anchor.row : row)
  store.setSelection(selectRows(first, row, mods.additive, selection))
}

export function clickColumnHeader(store: SheetStore, col: number, mods: { shift: boolean; additive: boolean }, from?: number) {
  const { selection } = store.state
  const first = from ?? (mods.shift ? selection.anchor.col : col)
  store.setSelection(selectColumns(first, col, mods.additive, selection))
}

export function selectEverything(store: SheetStore) {
  store.setSelection(selectAll(dims(store)))
}

export function jumpTo(store: SheetStore, pos: Pos) {
  store.setSelection(single(pos))
}

const KEY_DIRECTION: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

export function navigate(store: SheetStore, key: string, mods: Mods, pageRows: number): boolean {
  const { selection } = store.state
  const d = dims(store)
  const from = mods.shift ? selection.focus : selection.active
  const direction = KEY_DIRECTION[key]
  let target: Pos | null = null
  if (direction) target = mods.mod ? edge(from, direction, d, store.hasData) : step(from, direction, d)
  else if (key === 'Home') target = mods.mod ? { row: 0, col: 0 } : { row: from.row, col: 0 }
  else if (key === 'End') {
    const used = usedBounds(store.sheet())
    target = mods.mod ? { row: Math.max(0, used.rows - 1), col: Math.max(0, used.cols - 1) } : { row: from.row, col: Math.max(0, Math.min(d.cols - 1, usedColumnInRow(store, from.row))) }
  } else if (key === 'PageDown') target = step(from, 'down', d, pageRows)
  else if (key === 'PageUp') target = step(from, 'up', d, pageRows)
  if (!target) return false
  store.setSelection(mods.shift ? extendTo(selection, target) : single(target))
  return true
}

function usedColumnInRow(store: SheetStore, row: number): number {
  let last = 0
  for (let c = 0; c < store.sheet().colCount; c++) if (store.hasData(row, c)) last = c
  return last
}

export function afterCommit(store: SheetStore, key: 'Enter' | 'Tab', shift: boolean) {
  const origin = store.tabStart ?? store.state.selection.active
  const next = stepInside(store.state.selection, !shift, key === 'Tab', dims(store))
  if (key === 'Enter' && store.tabStart && !shift) {
    store.setSelection(single({ row: Math.min(dims(store).rows - 1, next.active.row), col: store.tabStart.col }))
    return
  }
  store.setSelection(next)
  if (key === 'Tab') store.tabStart = origin
}

export function selectionLabel(selection: Selection): string {
  const range = lastRange(selection)
  if (range.top === 0 && range.bottom >= MAX_ROWS - 1) return `${columnLabel(range.left)}:${columnLabel(range.right)}`
  if (range.left === 0 && range.right >= MAX_COLUMNS - 1) return `${range.top + 1}:${range.bottom + 1}`
  return rangeLabel(normalizeRange({ row: range.top, col: range.left }, { row: range.bottom, col: range.right }))
}
