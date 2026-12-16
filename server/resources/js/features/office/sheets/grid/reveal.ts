import type { SheetStore } from '../engine/SheetStore'
import { cellRect, layoutOf, HEADER_H, HEADER_W } from './geometry'

export function mountReveal(scroller: HTMLElement, store: SheetStore): () => void {
  let last = ''
  let sheet = store.state.activeId
  return store.subscribe(() => {
    const { selection, activeId, edit } = store.state
    if (activeId !== sheet) {
      sheet = activeId
      scroller.scrollTo(0, 0)
    }
    const key = `${activeId}:${selection.active.row}:${selection.active.col}:${selection.focus.row}:${selection.focus.col}`
    if (key === last || edit) return
    const focusMoved = !last.endsWith(`${selection.focus.row}:${selection.focus.col}`)
    last = key
    const target = focusMoved ? selection.focus : selection.active
    const data = store.state.data.get(activeId)
    if (!data) return
    const layout = layoutOf(store.state, data)
    const rect = cellRect(layout, target.row, target.col)
    if (!rect) return
    const zoom = store.state.zoom
    const frozenWidth = data.cols.offset(data.frozen.cols)
    const frozenHeight = data.rows.offset(data.frozen.rows)
    let dx = 0
    let dy = 0
    if (target.col >= data.frozen.cols) {
      if (rect.x < HEADER_W + frozenWidth) dx = (rect.x - HEADER_W - frozenWidth) * zoom
      else if (rect.x + rect.width > layout.width) dx = (rect.x + rect.width - layout.width) * zoom
    }
    if (target.row >= data.frozen.rows) {
      if (rect.y < HEADER_H + frozenHeight) dy = (rect.y - HEADER_H - frozenHeight) * zoom
      else if (rect.y + rect.height > layout.height) dy = (rect.y + rect.height - layout.height) * zoom
    }
    if (dx || dy) scroller.scrollBy(dx, dy)
  })
}
