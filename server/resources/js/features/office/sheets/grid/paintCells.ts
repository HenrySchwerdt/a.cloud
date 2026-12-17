import type { CellStyle } from '@/types/api'
import type { SheetStore } from '../engine/SheetStore'
import { conditionalStyle } from '../engine/conditional'
import { showValue } from '../engine/values'
import { cellRect, screenPos, type Layout, type Segment } from './geometry'
import { CELL_PAD_X, CELL_PAD_Y, DEFAULT_FONT_PT, FONT_FAMILY, PT_TO_PX, SHEET_COLORS } from './theme'

const BORDER_WIDTH: Record<string, number> = { thin: 1, hair: 1, dotted: 1, dashed: 1, medium: 2, mediumDashed: 2, thick: 3, double: 3 }
const measureCache = new Map<string, number>()

export function fontOf(style: CellStyle | undefined): string {
  const font = style?.font
  const size = (font?.size ?? DEFAULT_FONT_PT) * PT_TO_PX
  const name = font?.name ? `"${font.name}", ` : ''
  return `${font?.italic ? 'italic ' : ''}${font?.bold ? 'bold ' : ''}${size}px ${name}${FONT_FAMILY}`
}

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export function measure(ctx: Ctx2D, text: string): number {
  const key = `${ctx.font}|${text}`
  const cached = measureCache.get(key)
  if (cached !== undefined) return cached
  const width = ctx.measureText(text).width
  if (measureCache.size > 20000) measureCache.clear()
  measureCache.set(key, width)
  return width
}

function drawBorderSide(ctx: CanvasRenderingContext2D, side: { style: string; color?: string } | undefined, x1: number, y1: number, x2: number, y2: number) {
  if (!side || side.style === 'none') return
  ctx.strokeStyle = side.color ?? '#000000'
  ctx.lineWidth = BORDER_WIDTH[side.style] ?? 1
  ctx.setLineDash(side.style === 'dashed' || side.style === 'mediumDashed' ? [4, 2] : side.style === 'dotted' ? [1, 2] : [])
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.setLineDash([])
}

type Rect = { x: number; y: number; width: number; height: number }

function nextOccupiedRight(store: SheetStore, row: number, col: number, limit: number): number {
  let c = col + 1
  while (c < limit && !store.hasData(row, c)) c += 1
  return c
}

function drawText(ctx: CanvasRenderingContext2D, store: SheetStore, layout: Layout, row: number, col: number, rect: Rect, style: CellStyle | undefined, clipRight: number) {
  const shown = showValue(store.valueAt(row, col), style, store.state.locale)
  if (shown.text === '') return
  ctx.font = fontOf(style)
  const font = style?.font
  const underline = font?.underline
  const horizontal = style?.align?.horizontal
  const align = horizontal === 'center' || horizontal === 'centerContinuous' ? 'center' : horizontal === 'right' ? 'right' : horizontal === 'left' ? 'left' : shown.align
  const available = rect.width - CELL_PAD_X * 2
  let text = shown.text
  let width = measure(ctx, text)
  if (shown.number && width > available) text = '#'.repeat(Math.max(1, Math.floor(available / measure(ctx, '#'))))
  width = measure(ctx, text)
  const wrap = style?.align?.wrap === true && !shown.number
  const sizePx = (font?.size ?? DEFAULT_FONT_PT) * PT_TO_PX
  ctx.fillStyle = font?.color ?? shown.color ?? (shown.error ? SHEET_COLORS.error : SHEET_COLORS.text)
  ctx.textBaseline = 'alphabetic'
  ctx.save()
  const spill = align === 'left' && !wrap && width > available
  const clipWidth = spill ? Math.min(clipRight, screenRightOf(store, layout, row, col)) - rect.x : rect.width
  ctx.beginPath()
  ctx.rect(rect.x, rect.y, Math.max(clipWidth, rect.width), rect.height)
  ctx.clip()
  const lines = wrap ? wrapLines(ctx, text, available) : [text]
  const lineHeight = sizePx * 1.25
  const vertical = style?.align?.vertical
  const block = lines.length * lineHeight
  const top = vertical === 'top' ? rect.y + CELL_PAD_Y : vertical === 'center' ? rect.y + (rect.height - block) / 2 : rect.y + rect.height - CELL_PAD_Y - block
  lines.forEach((line, index) => {
    const w = measure(ctx, line)
    const x = align === 'right' ? rect.x + rect.width - CELL_PAD_X - w : align === 'center' ? rect.x + (rect.width - w) / 2 : rect.x + CELL_PAD_X
    const baseline = top + index * lineHeight + sizePx * 1.02
    ctx.fillText(line, x, baseline)
    if (underline) ctx.fillRect(x, baseline + 1.5, w, 1)
    if (font?.strike) ctx.fillRect(x, baseline - sizePx * 0.32, w, 1)
  })
  ctx.restore()
}

function screenRightOf(store: SheetStore, layout: Layout, row: number, col: number): number {
  const limit = layout.data.colCount
  const end = nextOccupiedRight(store, row, col, limit)
  const target = Math.min(end - 1, limit - 1)
  const rect = cellRect(layout, row, target)
  return rect ? rect.x + rect.width : layout.width
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(' ')) {
      const candidate = line === '' ? word : `${line} ${word}`
      if (line !== '' && measure(ctx, candidate) > width) {
        lines.push(line)
        line = word
      } else line = candidate
    }
    lines.push(line)
  }
  return lines
}

export function paintCell(ctx: CanvasRenderingContext2D, store: SheetStore, layout: Layout, row: number, col: number, rect: Rect, clipRight: number) {
  const cell = store.cellAt(row, col)
  const base = cell?.s === undefined ? undefined : store.state.styles[cell.s]
  const flagged = layout.data.conditionalFormats.length ? conditionalStyle(store, layout.data, row, col) : null
  const style: CellStyle | undefined = flagged ? { numFmt: base?.numFmt ?? null, border: base?.border ?? null, align: base?.align ?? null, fill: flagged.fill ?? base?.fill ?? null, font: { ...base?.font, ...(flagged.color ? { color: flagged.color } : {}), ...(flagged.bold ? { bold: true } : {}) } } : base
  if (style?.fill) {
    ctx.fillStyle = style.fill
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
  }
  if (cell) drawText(ctx, store, layout, row, col, rect, style, clipRight)
  const border = style?.border
  if (border) {
    const { x, y, width, height } = rect
    drawBorderSide(ctx, border.top, x, y, x + width, y)
    drawBorderSide(ctx, border.bottom, x, y + height, x + width, y + height)
    drawBorderSide(ctx, border.left, x, y, x, y + height)
    drawBorderSide(ctx, border.right, x + width, y, x + width, y + height)
  }
}

export function paintRegion(ctx: CanvasRenderingContext2D, store: SheetStore, layout: Layout, cols: Segment, rows: Segment, showGrid: boolean) {
  const { data } = layout
  const left = screenPos(data.cols, cols, cols.first)
  const top = screenPos(data.rows, rows, rows.first)
  const right = screenPos(data.cols, cols, cols.last)
  const bottom = screenPos(data.rows, rows, rows.last)
  ctx.save()
  ctx.beginPath()
  ctx.rect(left, top, right - left, bottom - top)
  ctx.clip()
  if (showGrid) {
    ctx.strokeStyle = SHEET_COLORS.line
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let c = cols.first; c < cols.last; c++) {
      const x = Math.round(screenPos(data.cols, cols, c) + data.cols.size(c)) - 0.5
      ctx.moveTo(x, top)
      ctx.lineTo(x, bottom)
    }
    for (let r = rows.first; r < rows.last; r++) {
      const y = Math.round(screenPos(data.rows, rows, r) + data.rows.size(r)) - 0.5
      ctx.moveTo(left, y)
      ctx.lineTo(right, y)
    }
    ctx.stroke()
  }
  for (let r = rows.first; r < rows.last; r++) {
    const height = data.rows.size(r)
    if (height === 0) continue
    const y = screenPos(data.rows, rows, r)
    for (let c = cols.first; c < cols.last; c++) {
      const width = data.cols.size(c)
      if (width === 0) continue
      if (!store.cellAt(r, c)) continue
      paintCell(ctx, store, layout, r, c, { x: screenPos(data.cols, cols, c), y, width: width - 1, height: height - 1 }, right)
    }
  }
  ctx.restore()
}
