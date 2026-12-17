import { parseRangeRef } from '../engine/addr'
import { cellRect, segmentFor, type Layout } from './geometry'
import { SHEET_COLORS } from './theme'

const SIZE = 16
const INSET = 2

function headerCells(layout: Layout) {
  const filter = layout.data.autoFilter
  const range = filter ? parseRangeRef(filter.range) : null
  if (!filter || !range || !segmentFor(layout.rows, range.top)) return []
  const out: { index: number; x: number; y: number; active: boolean }[] = []
  for (let col = range.left; col <= range.right; col++) {
    if (!segmentFor(layout.cols, col) || layout.data.cols.size(col) === 0) continue
    const rect = cellRect(layout, range.top, col)
    if (!rect) continue
    out.push({ index: col - range.left, x: rect.x + rect.width - SIZE - INSET, y: rect.y + Math.max(INSET, (rect.height - SIZE) / 2), active: filter.columns.some((column) => column.col === col - range.left) })
  }
  return out
}

export function filterButtonAt(layout: Layout, x: number, y: number): number | null {
  const hit = headerCells(layout).find((cell) => x >= cell.x && x <= cell.x + SIZE && y >= cell.y && y <= cell.y + SIZE)
  return hit ? hit.index : null
}

export function paintFilterButtons(ctx: CanvasRenderingContext2D, layout: Layout) {
  for (const cell of headerCells(layout)) {
    ctx.fillStyle = cell.active ? SHEET_COLORS.accent : SHEET_COLORS.paper
    ctx.strokeStyle = cell.active ? SHEET_COLORS.accent : SHEET_COLORS.headerLine
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(cell.x + 0.5, cell.y + 0.5, SIZE - 1, SIZE - 1, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = cell.active ? SHEET_COLORS.paper : SHEET_COLORS.headerText
    ctx.beginPath()
    ctx.moveTo(cell.x + 4, cell.y + 6)
    ctx.lineTo(cell.x + SIZE - 4, cell.y + 6)
    ctx.lineTo(cell.x + SIZE / 2, cell.y + 11)
    ctx.closePath()
    ctx.fill()
  }
}
