import type { Axis } from '../engine/axis'
import type { SheetData } from '../engine/sheetData'
import type { Range } from '../engine/addr'
import type { SheetsState } from '../engine/state'

export const HEADER_W = 46
export const HEADER_H = 24
export const RESIZE_GRAB = 4

export type Segment = { first: number; last: number; screen: number; content: number }

function axisSegments(axis: Axis, frozen: number, scroll: number, viewport: number, header: number, count: number): Segment[] {
  const out: Segment[] = []
  const frozenSize = axis.offset(Math.min(frozen, count))
  if (frozen > 0) out.push({ first: 0, last: Math.min(frozen, count), screen: header, content: 0 })
  const content = frozenSize + scroll
  const visible = Math.max(0, viewport - header - frozenSize)
  const first = Math.max(Math.min(frozen, count), axis.indexAt(content))
  const last = Math.min(count, axis.indexAt(content + visible) + 1)
  out.push({ first, last, screen: header + frozenSize, content })
  return out
}

export type Layout = { cols: Segment[]; rows: Segment[]; data: SheetData; width: number; height: number }

export function layoutOf(state: SheetsState, data: SheetData): Layout {
  const { width, height } = state.viewport
  const zoom = state.zoom
  return {
    data, width: width / zoom, height: height / zoom,
    cols: axisSegments(data.cols, data.frozen.cols, state.scroll.x / zoom, width / zoom, HEADER_W, data.colCount),
    rows: axisSegments(data.rows, data.frozen.rows, state.scroll.y / zoom, height / zoom, HEADER_H, data.rowCount),
  }
}

export function screenPos(axis: Axis, segment: Segment, index: number): number {
  return segment.screen + axis.offset(index) - segment.content
}

export function segmentFor(segments: readonly Segment[], index: number): Segment | null {
  return segments.find((segment) => index >= segment.first && index < segment.last) ?? null
}

export function indexAtScreen(axis: Axis, segments: readonly Segment[], position: number, count: number): number {
  for (let i = segments.length - 1; i >= 0; i--) {
    const segment = segments[i]
    if (segment && position >= segment.screen) return Math.max(0, Math.min(count - 1, axis.indexAt(position - segment.screen + segment.content)))
  }
  return 0
}

export type Hit =
  | { part: 'corner' }
  | { part: 'colHeader'; col: number; edge: boolean }
  | { part: 'rowHeader'; row: number; edge: boolean }
  | { part: 'cell'; row: number; col: number }

export function hitTest(layout: Layout, x: number, y: number): Hit {
  const { data } = layout
  const onCols = x >= HEADER_W
  const onRows = y >= HEADER_H
  if (!onCols && !onRows) return { part: 'corner' }
  const col = indexAtScreen(data.cols, layout.cols, x, data.colCount)
  const row = indexAtScreen(data.rows, layout.rows, y, data.rowCount)
  if (!onRows) return { part: 'colHeader', col: nearestEdge(data.cols, layout.cols, x, col), edge: nearEdge(data.cols, layout.cols, x) !== null }
  if (!onCols) return { part: 'rowHeader', row: nearestEdge(data.rows, layout.rows, y, row), edge: nearEdge(data.rows, layout.rows, y) !== null }
  return { part: 'cell', row, col }
}

export function nearEdge(axis: Axis, segments: readonly Segment[], position: number): number | null {
  for (const segment of segments) {
    for (let index = Math.max(segment.first, 0); index < segment.last; index++) {
      const end = screenPos(axis, segment, index) + axis.size(index)
      if (end > position + RESIZE_GRAB) break
      if (Math.abs(end - position) <= RESIZE_GRAB && axis.size(index) > 0) return index
    }
  }
  return null
}

function nearestEdge(axis: Axis, segments: readonly Segment[], position: number, fallback: number): number {
  return nearEdge(axis, segments, position) ?? fallback
}

export function rangeRect(layout: Layout, range: Range): { x: number; y: number; width: number; height: number } | null {
  const { data } = layout
  const right = Math.min(range.right, data.colCount - 1)
  const bottom = Math.min(range.bottom, data.rowCount - 1)
  const colSeg = segmentFor(layout.cols, range.left) ?? layout.cols[layout.cols.length - 1]
  const rowSeg = segmentFor(layout.rows, range.top) ?? layout.rows[layout.rows.length - 1]
  const lastCol = segmentFor(layout.cols, right) ?? colSeg
  const lastRow = segmentFor(layout.rows, bottom) ?? rowSeg
  if (!colSeg || !rowSeg || !lastCol || !lastRow) return null
  const x = screenPos(data.cols, colSeg, range.left)
  const y = screenPos(data.rows, rowSeg, range.top)
  return { x, y, width: screenPos(data.cols, lastCol, right) + data.cols.size(right) - x, height: screenPos(data.rows, lastRow, bottom) + data.rows.size(bottom) - y }
}

export function cellRect(layout: Layout, row: number, col: number) {
  return rangeRect(layout, { top: row, bottom: row, left: col, right: col })
}
