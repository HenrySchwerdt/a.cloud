import type { SheetStore } from '../engine/SheetStore'
import { layoutOf } from './geometry'
import { paintFilterButtons } from './paintFilter'
import { paintRegion } from './paintCells'
import { paintFormulaRefs, paintFrozenDivider, paintHeaders, paintMarching, paintSelection } from './paintChrome'
import { SHEET_COLORS } from './theme'

export function paintGrid(ctx: CanvasRenderingContext2D, store: SheetStore, dpr: number, phase: number) {
  const state = store.state
  const data = store.state.data.get(state.activeId)
  const { width, height } = state.viewport
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = SHEET_COLORS.paper
  ctx.fillRect(0, 0, width, height)
  if (!data) return
  ctx.save()
  ctx.scale(state.zoom, state.zoom)
  const layout = layoutOf(state, data)
  const showGrid = true
  for (const rows of layout.rows) for (const cols of layout.cols) paintRegion(ctx, store, layout, cols, rows, showGrid)
  paintFilterButtons(ctx, layout)
  paintFormulaRefs(ctx, store, layout)
  paintSelection(ctx, store, layout)
  paintMarching(ctx, store, layout, phase)
  paintHeaders(ctx, store, layout)
  paintFrozenDivider(ctx, layout)
  ctx.restore()
}
