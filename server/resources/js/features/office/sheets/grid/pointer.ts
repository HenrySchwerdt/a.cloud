import type { Pos, Range } from '../engine/addr'
import { beginEdit, commitEdit, pointRange } from '../engine/editing'
import { clickCell, clickColumnHeader, clickRowHeader, dragTo, selectEverything } from '../engine/navigation'
import { lastRange } from '../engine/selection'
import type { SheetStore } from '../engine/SheetStore'
import { fillCells } from '../engine/fill'
import { frame } from '@/ui/timers'
import { resizeAxis } from '../engine/axisOps'
import { filterButtonAt } from './paintFilter'
import { autofitAxis } from './autofit'
import { hitTest, layoutOf, nearEdge, rangeRect, HEADER_H, HEADER_W, type Hit } from './geometry'

type Drag =
  | { kind: 'cells' }
  | { kind: 'point'; from: Pos }
  | { kind: 'cols'; first: number }
  | { kind: 'rows'; first: number }
  | { kind: 'resize'; axis: 'row' | 'col'; index: number; start: number; size: number }
  | { kind: 'fill'; source: Range }

export type PointerLike = { clientX: number; clientY: number; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; button: number; detail: number }
const HANDLE_GRAB = 7
const AUTOSCROLL_EDGE = 24

export class GridPointer {
  private drag: Drag | null = null
  private last = { x: 0, y: 0 }
  private stopScroll: (() => void) | null = null

  constructor(private store: SheetStore, private scroller: HTMLElement, private focus: () => void) {}

  private local(event: { clientX: number; clientY: number }) {
    const rect = this.scroller.getBoundingClientRect()
    const zoom = this.store.state.zoom
    return { x: (event.clientX - rect.left) / zoom, y: (event.clientY - rect.top) / zoom }
  }

  private layout() {
    return layoutOf(this.store.state, this.store.sheet())
  }

  private onHandle(x: number, y: number): boolean {
    if (this.store.state.edit || !this.store.state.writable) return false
    const rect = rangeRect(this.layout(), lastRange(this.store.state.selection))
    if (!rect) return false
    return Math.abs(x - (rect.x + rect.width)) <= HANDLE_GRAB && Math.abs(y - (rect.y + rect.height)) <= HANDLE_GRAB
  }

  hitAt(event: { clientX: number; clientY: number }): Hit {
    const { x, y } = this.local(event)
    return hitTest(this.layout(), x, y)
  }

  hover(event: { clientX: number; clientY: number }): string {
    if (this.drag) return this.drag.kind === 'resize' ? (this.drag.axis === 'col' ? 'col-resize' : 'row-resize') : 'default'
    const { x, y } = this.local(event)
    if (this.onHandle(x, y)) return 'crosshair'
    const hit = hitTest(this.layout(), x, y)
    if (hit.part === 'colHeader' && hit.edge) return 'col-resize'
    if (hit.part === 'rowHeader' && hit.edge) return 'row-resize'
    return 'default'
  }

  down(event: PointerLike): boolean {
    if (event.button !== 0) return false
    const { x, y } = this.local(event)
    this.last = { x, y }
    const additive = event.metaKey || event.ctrlKey
    const mods = { shift: event.shiftKey, additive }
    const layout = this.layout()
    if (this.onHandle(x, y)) {
      this.drag = { kind: 'fill', source: lastRange(this.store.state.selection) }
      return true
    }
    const filterCol = layout.data.autoFilter ? filterButtonAt(layout, x, y) : null
    if (filterCol !== null) {
      this.store.set({ filterMenu: { col: filterCol, x: event.clientX, y: event.clientY } })
      return true
    }
    const hit = hitTest(layout, x, y)
    if (hit.part === 'cell' && this.store.state.edit && this.pointInFormula(hit, mods.shift)) return true
    if (this.store.state.edit) commitEdit(this.store)
    if (hit.part === 'cell') {
      clickCell(this.store, { row: hit.row, col: hit.col }, mods)
      this.drag = { kind: 'cells' }
    } else if (hit.part === 'colHeader') {
      if (hit.edge) this.drag = { kind: 'resize', axis: 'col', index: hit.col, start: x, size: layout.data.cols.size(hit.col) }
      else {
        clickColumnHeader(this.store, hit.col, mods)
        this.drag = { kind: 'cols', first: hit.col }
      }
    } else if (hit.part === 'rowHeader') {
      if (hit.edge) this.drag = { kind: 'resize', axis: 'row', index: hit.row, start: y, size: layout.data.rows.size(hit.row) }
      else {
        clickRowHeader(this.store, hit.row, mods)
        this.drag = { kind: 'rows', first: hit.row }
      }
    } else selectEverything(this.store)
    return true
  }

  private pointInFormula(hit: Extract<Hit, { part: 'cell' }>, extend: boolean): boolean {
    const range = { top: hit.row, bottom: hit.row, left: hit.col, right: hit.col }
    if (!pointRange(this.store, range, extend)) return false
    this.drag = { kind: 'point', from: { row: hit.row, col: hit.col } }
    return true
  }

  move(event: { clientX: number; clientY: number }) {
    const drag = this.drag
    if (!drag) return
    const { x, y } = this.local(event)
    this.last = { x, y }
    this.apply(drag, x, y)
    this.autoscroll(drag, event)
  }

  private apply(drag: Drag, x: number, y: number) {
    const layout = this.layout()
    const hit = hitTest(layout, Math.max(HEADER_W, x), Math.max(HEADER_H, y))
    if (drag.kind === 'resize') {
      const delta = drag.axis === 'col' ? x - drag.start : y - drag.start
      resizeAxis(this.store, drag.axis, drag.index, Math.max(0, Math.round(drag.size + delta)), false)
    } else if (drag.kind === 'cells' && hit.part === 'cell') dragTo(this.store, { row: hit.row, col: hit.col })
    else if (drag.kind === 'point' && hit.part === 'cell') {
      const from = drag.from
      pointRange(this.store, { top: Math.min(from.row, hit.row), bottom: Math.max(from.row, hit.row), left: Math.min(from.col, hit.col), right: Math.max(from.col, hit.col) }, true)
    } else if (drag.kind === 'cols') clickColumnHeader(this.store, hitColumn(layout, x), { shift: false, additive: false }, drag.first)
    else if (drag.kind === 'rows') clickRowHeader(this.store, hitRow(layout, y), { shift: false, additive: false }, drag.first)
    else if (drag.kind === 'fill' && hit.part === 'cell') this.store.set({ fillPreview: fillTarget(drag.source, hit.row, hit.col) }, true)
  }

  private autoscroll(drag: Drag, event: { clientX: number; clientY: number }) {
    this.stopScroll?.()
    this.stopScroll = null
    if (drag.kind === 'resize') return
    const box = this.scroller.getBoundingClientRect()
    const dx = event.clientX > box.right - AUTOSCROLL_EDGE ? 12 : event.clientX < box.left + HEADER_W + AUTOSCROLL_EDGE / 2 ? -12 : 0
    const dy = event.clientY > box.bottom - AUTOSCROLL_EDGE ? 12 : event.clientY < box.top + HEADER_H + AUTOSCROLL_EDGE / 2 ? -12 : 0
    if (!dx && !dy) return
    const tick = () => {
      if (!this.drag) return
      this.scroller.scrollBy(dx, dy)
      this.apply(this.drag, this.last.x + dx, this.last.y + dy)
      this.stopScroll = frame(tick)
    }
    this.stopScroll = frame(tick)
  }

  up() {
    const drag = this.drag
    this.drag = null
    this.stopScroll?.()
    this.stopScroll = null
    if (!drag) return
    if (drag.kind === 'resize') {
      const data = this.store.sheet()
      const size = drag.axis === 'col' ? data.cols.size(drag.index) : data.rows.size(drag.index)
      resizeAxis(this.store, drag.axis, drag.index, size, true)
    } else if (drag.kind === 'fill') this.finishFill(drag.source)
    this.focus()
  }

  private finishFill(source: Range) {
    const target = this.store.state.fillPreview
    this.store.set({ fillPreview: null }, true)
    if (!target) return
    const cells = fillCells((row, col) => this.store.cellAt(row, col), source, target)
    if (this.store.commit(cells)) this.store.setSelection({ ranges: [target], anchor: { row: target.top, col: target.left }, focus: { row: target.bottom, col: target.right }, active: { row: target.top, col: target.left } })
  }

  doubleClick(event: { clientX: number; clientY: number }) {
    const { x, y } = this.local(event)
    const layout = this.layout()
    const hit = hitTest(layout, x, y)
    if (hit.part === 'cell' && !this.onHandle(x, y)) beginEdit(this.store, { source: 'cell', mode: 'edit' })
    else if (hit.part === 'colHeader' && hit.edge) autofitAxis(this.store, 'col', nearEdge(layout.data.cols, layout.cols, x) ?? hit.col)
    else if (hit.part === 'rowHeader' && hit.edge) autofitAxis(this.store, 'row', nearEdge(layout.data.rows, layout.rows, y) ?? hit.row)
  }
}

function hitColumn(layout: ReturnType<typeof layoutOf>, x: number): number {
  const hit = hitTest(layout, Math.max(HEADER_W, x), 0)
  return hit.part === 'colHeader' ? hit.col : 0
}

function hitRow(layout: ReturnType<typeof layoutOf>, y: number): number {
  const hit = hitTest(layout, 0, Math.max(HEADER_H, y))
  return hit.part === 'rowHeader' ? hit.row : 0
}

function fillTarget(source: Range, row: number, col: number): Range | null {
  const down = row - source.bottom
  const up = source.top - row
  const right = col - source.right
  const left = source.left - col
  const best = Math.max(down, up, right, left)
  if (best <= 0) return null
  if (best === down) return { ...source, bottom: row }
  if (best === up) return { ...source, top: row }
  if (best === right) return { ...source, right: col }
  return { ...source, left: col }
}

