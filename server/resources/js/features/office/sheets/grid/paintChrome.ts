import { columnLabel, rangeContains, type Range } from '../engine/addr'
import { wholeColumns, wholeRows, lastRange } from '../engine/selection'
import type { SheetStore } from '../engine/SheetStore'
import { formulaRefs } from '../engine/refColors'
import { HEADER_H, HEADER_W, rangeRect, screenPos, type Layout } from './geometry'
import { FONT_FAMILY, SHEET_COLORS } from './theme'

const HEADER_FONT = `11px ${FONT_FAMILY}`

type Fill = 'plain' | 'selected' | 'whole'

function headerStyle(fill: Fill, ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = fill === 'whole' ? SHEET_COLORS.headerWholeFill : fill === 'selected' ? SHEET_COLORS.headerSelectedFill : SHEET_COLORS.headerFill
}

function textColor(fill: Fill): string {
  return fill === 'whole' ? SHEET_COLORS.headerWholeText : fill === 'selected' ? SHEET_COLORS.headerSelectedText : SHEET_COLORS.headerText
}

function columnFill(ranges: readonly Range[], col: number): Fill {
  const hit = ranges.filter((range) => col >= range.left && col <= range.right)
  if (hit.some(wholeColumns)) return 'whole'
  return hit.length ? 'selected' : 'plain'
}

function rowFill(ranges: readonly Range[], row: number): Fill {
  const hit = ranges.filter((range) => row >= range.top && row <= range.bottom)
  if (hit.some(wholeRows)) return 'whole'
  return hit.length ? 'selected' : 'plain'
}

export function paintHeaders(ctx: CanvasRenderingContext2D, store: SheetStore, layout: Layout) {
  const { data } = layout
  const ranges = store.state.selection.ranges
  ctx.font = HEADER_FONT
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = SHEET_COLORS.headerFill
  ctx.fillRect(0, 0, layout.width, HEADER_H)
  ctx.fillRect(0, 0, HEADER_W, layout.height)
  for (const cols of layout.cols) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(screenPos(data.cols, cols, cols.first), 0, screenPos(data.cols, cols, cols.last) - screenPos(data.cols, cols, cols.first), HEADER_H)
    ctx.clip()
    for (let c = cols.first; c < cols.last; c++) {
      const width = data.cols.size(c)
      if (width === 0) continue
      const x = screenPos(data.cols, cols, c)
      const fill = columnFill(ranges, c)
      headerStyle(fill, ctx)
      ctx.fillRect(x, 0, width, HEADER_H)
      ctx.fillStyle = textColor(fill)
      ctx.font = fill === 'plain' ? HEADER_FONT : `bold ${HEADER_FONT}`
      ctx.fillText(columnLabel(c), x + width / 2, HEADER_H / 2 + 0.5)
      ctx.fillStyle = SHEET_COLORS.headerLine
      ctx.fillRect(x + width - 1, 0, 1, HEADER_H)
    }
    ctx.restore()
  }
  for (const rows of layout.rows) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, screenPos(data.rows, rows, rows.first), HEADER_W, screenPos(data.rows, rows, rows.last) - screenPos(data.rows, rows, rows.first))
    ctx.clip()
    for (let r = rows.first; r < rows.last; r++) {
      const height = data.rows.size(r)
      if (height === 0) continue
      const y = screenPos(data.rows, rows, r)
      const fill = rowFill(ranges, r)
      headerStyle(fill, ctx)
      ctx.fillRect(0, y, HEADER_W, height)
      ctx.fillStyle = textColor(fill)
      ctx.font = fill === 'plain' ? HEADER_FONT : `bold ${HEADER_FONT}`
      ctx.fillText(String(r + 1), HEADER_W / 2, y + height / 2 + 0.5)
      ctx.fillStyle = SHEET_COLORS.headerLine
      ctx.fillRect(0, y + height - 1, HEADER_W, 1)
    }
    ctx.restore()
  }
  ctx.fillStyle = SHEET_COLORS.headerFill
  ctx.fillRect(0, 0, HEADER_W, HEADER_H)
  ctx.fillStyle = SHEET_COLORS.headerLine
  ctx.fillRect(HEADER_W - 1, 0, 1, layout.height)
  ctx.fillRect(0, HEADER_H - 1, layout.width, 1)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

export function paintFrozenDivider(ctx: CanvasRenderingContext2D, layout: Layout) {
  const { data } = layout
  ctx.fillStyle = SHEET_COLORS.frozenLine
  if (data.frozen.cols > 0) ctx.fillRect(HEADER_W + data.cols.offset(data.frozen.cols) - 1, 0, 2, layout.height)
  if (data.frozen.rows > 0) ctx.fillRect(0, HEADER_H + data.rows.offset(data.frozen.rows) - 1, layout.width, 2)
}

function clipToBody(ctx: CanvasRenderingContext2D, layout: Layout) {
  ctx.beginPath()
  ctx.rect(HEADER_W, HEADER_H, layout.width - HEADER_W, layout.height - HEADER_H)
  ctx.clip()
}

export function paintSelection(ctx: CanvasRenderingContext2D, store: SheetStore, layout: Layout) {
  const { selection } = store.state
  ctx.save()
  clipToBody(ctx, layout)
  const active = rangeRect(layout, { top: selection.active.row, bottom: selection.active.row, left: selection.active.col, right: selection.active.col })
  for (const range of selection.ranges) {
    const rect = rangeRect(layout, range)
    if (!rect) continue
    const single = range.top === range.bottom && range.left === range.right
    if (!single) {
      ctx.fillStyle = SHEET_COLORS.rangeFill
      ctx.beginPath()
      ctx.rect(rect.x, rect.y, rect.width, rect.height)
      if (active && rangeContains(range, selection.active.row, selection.active.col)) ctx.rect(active.x, active.y, active.width, active.height)
      ctx.fill('evenodd')
    }
    ctx.strokeStyle = SHEET_COLORS.accent
    ctx.lineWidth = 2
    ctx.strokeRect(rect.x, rect.y, rect.width - 1, rect.height - 1)
  }
  const last = lastRange(selection)
  const rect = rangeRect(layout, last)
  if (rect && !store.state.edit) {
    ctx.fillStyle = SHEET_COLORS.accent
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(rect.x + rect.width - 1, rect.y + rect.height - 1, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}

export function paintMarching(ctx: CanvasRenderingContext2D, store: SheetStore, layout: Layout, phase: number) {
  const { marching, activeId } = store.state
  if (!marching || marching.sheetId !== activeId) return
  ctx.save()
  clipToBody(ctx, layout)
  ctx.strokeStyle = SHEET_COLORS.accent
  ctx.lineWidth = 2
  ctx.setLineDash([4, 4])
  ctx.lineDashOffset = -phase
  for (const range of marching.ranges) {
    const rect = rangeRect(layout, range)
    if (rect) ctx.strokeRect(rect.x + 1, rect.y + 1, rect.width - 3, rect.height - 3)
  }
  ctx.restore()
}

export function paintFormulaRefs(ctx: CanvasRenderingContext2D, store: SheetStore, layout: Layout) {
  const edit = store.state.edit
  if (!edit) return
  const sheetName = store.state.sheets.find((sheet) => sheet.id === store.state.activeId)?.name
  ctx.save()
  clipToBody(ctx, layout)
  for (const ref of formulaRefs(edit.text)) {
    if (ref.sheet !== null && ref.sheet !== sheetName) continue
    const rect = rangeRect(layout, ref.range)
    if (!rect) continue
    ctx.fillStyle = `${ref.color}1f`
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
    ctx.strokeStyle = ref.color
    ctx.lineWidth = 2
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2)
  }
  ctx.restore()
}
