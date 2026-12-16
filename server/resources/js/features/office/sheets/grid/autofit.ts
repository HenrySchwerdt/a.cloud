import { keyCol, keyRow } from '../engine/addr'
import { resizeAxis } from '../engine/axisOps'
import type { SheetStore } from '../engine/SheetStore'
import { showValue } from '../engine/values'
import { fontOf, measure, type Ctx2D } from './paintCells'
import { CELL_PAD_X } from './theme'

let scratch: Ctx2D | null = null

function context(): Ctx2D | null {
  scratch ??= new OffscreenCanvas(1, 1).getContext('2d')
  return scratch
}

export function fitWidth(store: SheetStore, col: number): number {
  const ctx = context()
  if (!ctx) return 100
  let widest = 0
  for (const [key, cell] of store.sheet().cells) {
    if (keyCol(key) !== col) continue
    const style = cell.s === undefined ? undefined : store.state.styles[cell.s]
    ctx.font = fontOf(style)
    const shown = showValue(store.valueAt(keyRow(key), col), style, store.state.locale).text
    for (const line of shown.split('\n')) widest = Math.max(widest, measure(ctx, line))
  }
  return Math.max(30, Math.ceil(widest + CELL_PAD_X * 2 + 4))
}

export function autofitAxis(store: SheetStore, axis: 'row' | 'col', index: number) {
  if (axis === 'col') resizeAxis(store, 'col', index, fitWidth(store, index), true)
  else resizeAxis(store, 'row', index, 21, true)
}
