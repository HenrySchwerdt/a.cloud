export type Rect = { left: number; top: number; right: number; bottom: number }

export type ItemLayout = {
  count: number
  columns: number
  itemWidth: number
  itemHeight: number
  gap: number
  paddingLeft: number
  paddingTop: number
}

export function normalizeRect(ax: number, ay: number, bx: number, by: number): Rect {
  return { left: Math.min(ax, bx), top: Math.min(ay, by), right: Math.max(ax, bx), bottom: Math.max(ay, by) }
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

export function itemRect(layout: ItemLayout, index: number): Rect {
  const column = index % layout.columns
  const row = Math.floor(index / layout.columns)
  const left = layout.paddingLeft + column * (layout.itemWidth + layout.gap)
  const top = layout.paddingTop + row * (layout.itemHeight + layout.gap)
  return { left, top, right: left + layout.itemWidth, bottom: top + layout.itemHeight }
}

export function indicesInRect(rect: Rect, layout: ItemLayout): number[] {
  if (layout.count === 0) return []
  const rowSpan = layout.itemHeight + layout.gap
  const firstRow = Math.max(0, Math.floor((rect.top - layout.paddingTop) / rowSpan))
  const lastRow = Math.floor((rect.bottom - layout.paddingTop) / rowSpan)
  const found: number[] = []
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = 0; column < layout.columns; column += 1) {
      const index = row * layout.columns + column
      if (index >= layout.count) break
      if (intersects(rect, itemRect(layout, index))) found.push(index)
    }
  }
  return found
}
