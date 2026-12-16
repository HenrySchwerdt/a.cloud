import type { Cell, CellBorder, CellStyle } from '@/types/api'
import { keyCol, keyRow, posKey, type Range } from './addr'
import { axisStyle, setAxisStyle } from './axisOps'
import { clampRange, lastRange, wholeColumns, wholeRows } from './selection'
import type { SheetStore } from './SheetStore'
import { BLANK_STYLE, isBlank, mergeStyle, type StylePatch } from './styles'

const MAX_BLANK_CELLS = 20000
const SIDES = ['top', 'bottom', 'left', 'right'] as const
type Side = (typeof SIDES)[number]

export function styleAt(store: SheetStore, row: number, col: number): CellStyle | undefined {
  const index = store.cellAt(row, col)?.s
  return index === undefined ? undefined : store.state.styles[index]
}

export function activeStyle(store: SheetStore): CellStyle {
  const { active } = store.state.selection
  return styleAt(store, active.row, active.col) ?? BLANK_STYLE
}

function withStyle(store: SheetStore, cell: Cell | undefined, style: CellStyle): Cell | null {
  const rest: Cell = { ...cell }
  delete rest.s
  if (!isBlank(style)) rest.s = store.internStyle(style)
  return Object.keys(rest).length ? rest : null
}

function eachTarget(store: SheetStore, range: Range, visit: (row: number, col: number) => void) {
  const data = store.sheet()
  const clamped = clampRange(range, { rows: data.rowCount, cols: data.colCount })
  const area = (clamped.bottom - clamped.top + 1) * (clamped.right - clamped.left + 1)
  if (area <= MAX_BLANK_CELLS && !wholeColumns(range) && !wholeRows(range)) {
    for (let r = clamped.top; r <= clamped.bottom; r++) for (let c = clamped.left; c <= clamped.right; c++) visit(r, c)
    return
  }
  for (const key of data.cells.keys()) {
    const row = keyRow(key)
    const col = keyCol(key)
    if (row >= clamped.top && row <= clamped.bottom && col >= clamped.left && col <= clamped.right) visit(row, col)
  }
}

export function applyStyle(store: SheetStore, patch: StylePatch | ((current: CellStyle | undefined, row: number, col: number) => StylePatch)) {
  const changes = new Map<number, Cell | null>()
  for (const range of store.state.selection.ranges) {
    eachTarget(store, range, (row, col) => {
      const current = styleAt(store, row, col)
      const resolved = typeof patch === 'function' ? patch(current, row, col) : patch
      changes.set(posKey(row, col), withStyle(store, store.cellAt(row, col), mergeStyle(current, resolved)))
    })
    if (wholeColumns(range)) for (let c = range.left; c <= Math.min(range.right, store.sheet().colCount - 1); c++) setAxisStyle(store, 'col', c, mergeStyle(axisStyle(store, 'col', c), typeof patch === 'function' ? patch(undefined, 0, c) : patch))
    if (wholeRows(range)) for (let r = range.top; r <= Math.min(range.bottom, store.sheet().rowCount - 1); r++) setAxisStyle(store, 'row', r, mergeStyle(axisStyle(store, 'row', r), typeof patch === 'function' ? patch(undefined, r, 0) : patch))
  }
  store.commit(changes)
}

export function toggle(store: SheetStore, read: (style: CellStyle) => boolean, on: StylePatch, off: StylePatch) {
  applyStyle(store, read(activeStyle(store)) ? off : on)
}

export function clearFormatting(store: SheetStore) {
  applyStyle(store, { numFmt: null, font: { bold: null, italic: null, underline: null, strike: null, color: null, name: null, size: null }, fill: null, border: null, align: { horizontal: null, vertical: null, wrap: null, indent: null } })
}

export type BorderKind = 'all' | 'inner' | 'horizontal' | 'vertical' | 'outer' | 'left' | 'top' | 'right' | 'bottom' | 'clear'

function sidesFor(kind: BorderKind, range: Range, row: number, col: number): Side[] {
  const first = { top: row === range.top, bottom: row === range.bottom, left: col === range.left, right: col === range.right }
  const out: Side[] = []
  const edge = (side: Side, isOuter: boolean) => { if (isOuter) out.push(side) }
  if (kind === 'all') out.push(...SIDES)
  if (kind === 'outer') SIDES.forEach((side) => edge(side, first[side]))
  if (kind === 'left') edge('left', first.left)
  if (kind === 'right') edge('right', first.right)
  if (kind === 'top') edge('top', first.top)
  if (kind === 'bottom') edge('bottom', first.bottom)
  if (kind === 'inner' || kind === 'horizontal') { if (!first.bottom) out.push('bottom'); if (!first.top) out.push('top') }
  if (kind === 'inner' || kind === 'vertical') { if (!first.right) out.push('right'); if (!first.left) out.push('left') }
  return out
}

export function applyBorders(store: SheetStore, kind: BorderKind, color: string, style: string) {
  const range = lastRange(store.state.selection)
  const changes = new Map<number, Cell | null>()
  eachTarget(store, range, (row, col) => {
    const current = styleAt(store, row, col)
    let border: CellBorder | null
    if (kind === 'clear') border = null
    else {
      const next: CellBorder = { ...current?.border }
      for (const side of sidesFor(kind, range, row, col)) next[side] = { style, color }
      border = next
    }
    changes.set(posKey(row, col), withStyle(store, store.cellAt(row, col), mergeStyle(current, { border })))
  })
  store.commit(changes)
}
