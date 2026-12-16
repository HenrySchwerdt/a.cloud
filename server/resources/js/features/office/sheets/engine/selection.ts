import { MAX_COLUMNS, MAX_ROWS, normalizeRange, rangeContains, type Pos, type Range } from './addr'

export type Selection = { ranges: readonly Range[]; anchor: Pos; focus: Pos; active: Pos }
export type Dims = { rows: number; cols: number }
export type Direction = 'up' | 'down' | 'left' | 'right'
export type HasData = (row: number, col: number) => boolean

export function single(pos: Pos): Selection {
  return { ranges: [{ top: pos.row, bottom: pos.row, left: pos.col, right: pos.col }], anchor: pos, focus: pos, active: pos }
}

export function lastRange(selection: Selection): Range {
  return selection.ranges[selection.ranges.length - 1] ?? normalizeRange(selection.anchor, selection.anchor)
}

export function clampPos(pos: Pos, dims: Dims): Pos {
  return { row: Math.max(0, Math.min(dims.rows - 1, pos.row)), col: Math.max(0, Math.min(dims.cols - 1, pos.col)) }
}

export function clampRange(range: Range, dims: Dims): Range {
  return { top: range.top, left: range.left, bottom: Math.min(range.bottom, dims.rows - 1), right: Math.min(range.right, dims.cols - 1) }
}

export function wholeRows(range: Range): boolean {
  return range.left === 0 && range.right >= MAX_COLUMNS - 1
}

export function wholeColumns(range: Range): boolean {
  return range.top === 0 && range.bottom >= MAX_ROWS - 1
}

export function click(pos: Pos, additive: boolean, selection: Selection): Selection {
  if (!additive) return single(pos)
  return { ranges: [...selection.ranges, normalizeRange(pos, pos)], anchor: pos, focus: pos, active: pos }
}

export function extendTo(selection: Selection, focus: Pos): Selection {
  const ranges = [...selection.ranges.slice(0, -1), normalizeRange(selection.anchor, focus)]
  return { ...selection, ranges, focus }
}

export function selectRows(first: number, last: number, additive: boolean, selection: Selection): Selection {
  const range: Range = { top: Math.min(first, last), bottom: Math.max(first, last), left: 0, right: MAX_COLUMNS - 1 }
  const anchor = { row: first, col: 0 }
  return { ranges: additive ? [...selection.ranges, range] : [range], anchor, focus: { row: last, col: 0 }, active: anchor }
}

export function selectColumns(first: number, last: number, additive: boolean, selection: Selection): Selection {
  const range: Range = { left: Math.min(first, last), right: Math.max(first, last), top: 0, bottom: MAX_ROWS - 1 }
  const anchor = { row: 0, col: first }
  return { ranges: additive ? [...selection.ranges, range] : [range], anchor, focus: { row: 0, col: last }, active: anchor }
}

export function selectAll(dims: Dims): Selection {
  const range: Range = { top: 0, left: 0, bottom: MAX_ROWS - 1, right: MAX_COLUMNS - 1 }
  const active = { row: 0, col: 0 }
  void dims
  return { ranges: [range], anchor: active, focus: { row: MAX_ROWS - 1, col: MAX_COLUMNS - 1 }, active }
}

const DELTA: Record<Direction, Pos> = { up: { row: -1, col: 0 }, down: { row: 1, col: 0 }, left: { row: 0, col: -1 }, right: { row: 0, col: 1 } }

export function step(pos: Pos, direction: Direction, dims: Dims, count = 1): Pos {
  const delta = DELTA[direction]
  return clampPos({ row: pos.row + delta.row * count, col: pos.col + delta.col * count }, dims)
}

export function edge(pos: Pos, direction: Direction, dims: Dims, hasData: HasData): Pos {
  const delta = DELTA[direction]
  const inside = (p: Pos) => p.row >= 0 && p.col >= 0 && p.row < dims.rows && p.col < dims.cols
  const at = (p: Pos) => hasData(p.row, p.col)
  let current = pos
  const next = { row: current.row + delta.row, col: current.col + delta.col }
  if (!inside(next)) return current
  if (at(current) && at(next)) {
    while (inside({ row: current.row + delta.row, col: current.col + delta.col }) && at({ row: current.row + delta.row, col: current.col + delta.col })) current = { row: current.row + delta.row, col: current.col + delta.col }
    return current
  }
  current = next
  while (!at(current)) {
    const following = { row: current.row + delta.row, col: current.col + delta.col }
    if (!inside(following)) return current
    current = following
  }
  return current
}

function isPoint(range: Range): boolean {
  return range.top === range.bottom && range.left === range.right
}

export function stepInside(selection: Selection, forward: boolean, horizontal: boolean, dims: Dims): Selection {
  const ranges = selection.ranges
  const range = lastRange(selection)
  const multi = !isPoint(range) || ranges.length > 1
  if (!multi) {
    const next = step(selection.active, horizontal ? (forward ? 'right' : 'left') : forward ? 'down' : 'up', dims)
    return single(next)
  }
  const bottom = Math.min(range.bottom, dims.rows - 1)
  const right = Math.min(range.right, dims.cols - 1)
  let { row, col } = selection.active
  if (horizontal) {
    col += forward ? 1 : -1
    if (col > right) { col = range.left; row += 1 }
    if (col < range.left) { col = right; row -= 1 }
    if (row > bottom) row = range.top
    if (row < range.top) row = bottom
  } else {
    row += forward ? 1 : -1
    if (row > bottom) { row = range.top; col += 1 }
    if (row < range.top) { row = bottom; col -= 1 }
    if (col > right) col = range.left
    if (col < range.left) col = right
  }
  return { ...selection, active: { row, col } }
}

export function cellSelected(selection: Selection, row: number, col: number): boolean {
  return selection.ranges.some((range) => rangeContains(range, row, col))
}
