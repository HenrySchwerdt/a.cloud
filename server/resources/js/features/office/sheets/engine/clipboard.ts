import type { Cell } from '@/types/api'
import { posKey, rangeSize, type Range } from './addr'
import { escapeHtml, htmlRows, internalPayload, parseTsv, toTsv } from './clipboardText'
import { shiftFormula } from './formula'
import { clampRange, lastRange } from './selection'
import type { SheetStore } from './SheetStore'
import { parseInput } from './cellInput'
import { showValue } from './values'

export type ClipPayload = { rows: number; cols: number; cells: readonly (readonly [number, number, Cell])[]; values: readonly (readonly [number, number, number | string | boolean])[]; origin: { top: number; left: number } }
export type Copied = { text: string; html: string; payload: ClipPayload }

function copyRange(store: SheetStore): Range {
  const range = lastRange(store.state.selection)
  const data = store.sheet()
  return clampRange(range, { rows: data.rowCount, cols: data.colCount })
}

function cssOf(store: SheetStore, cell: Cell | undefined): string {
  const style = cell?.s === undefined ? undefined : store.state.styles[cell.s]
  if (!style) return ''
  const parts: string[] = []
  if (style.font?.bold) parts.push('font-weight:bold')
  if (style.font?.italic) parts.push('font-style:italic')
  if (style.font?.color) parts.push(`color:${style.font.color}`)
  if (style.font?.size) parts.push(`font-size:${style.font.size}pt`)
  if (style.fill) parts.push(`background-color:${style.fill}`)
  if (style.align?.horizontal) parts.push(`text-align:${style.align.horizontal}`)
  return parts.join(';')
}

export function buildCopy(store: SheetStore): Copied {
  const range = copyRange(store)
  const { rows, cols } = rangeSize(range)
  const text: string[][] = []
  const cells: [number, number, Cell][] = []
  const values: [number, number, number | string | boolean][] = []
  const htmlRowsOut: string[] = []
  for (let r = 0; r < rows; r++) {
    const line: string[] = []
    const htmlCells: string[] = []
    for (let c = 0; c < cols; c++) {
      const row = range.top + r
      const col = range.left + c
      const cell = store.cellAt(row, col)
      const value = store.valueAt(row, col)
      const style = cell?.s === undefined ? undefined : store.state.styles[cell.s]
      const shown = showValue(value, style, store.state.locale).text
      line.push(shown)
      htmlCells.push(`<td style="${cssOf(store, cell)}">${escapeHtml(shown).replace(/\n/g, '<br>')}</td>`)
      if (cell) cells.push([r, c, cell])
      if (value !== null && typeof value !== 'object') values.push([r, c, value])
    }
    text.push(line)
    htmlRowsOut.push(`<tr>${htmlCells.join('')}</tr>`)
  }
  const payload: ClipPayload = { rows, cols, cells, values, origin: { top: range.top, left: range.left } }
  const html = `<meta charset="utf-8"><table data-acloud-sheets="${escapeHtml(JSON.stringify(payload))}"><tbody>${htmlRowsOut.join('')}</tbody></table>`
  return { text: toTsv(text), html, payload }
}

export type PasteMode = 'all' | 'values'

function internalCells(payload: ClipPayload, target: { row: number; col: number }, mode: PasteMode, store: SheetStore): Map<number, Cell | null> {
  const out = new Map<number, Cell | null>()
  for (let r = 0; r < payload.rows; r++) for (let c = 0; c < payload.cols; c++) out.set(posKey(target.row + r, target.col + c), null)
  const values = new Map(payload.values.map(([r, c, v]) => [`${r}:${c}`, v]))
  for (const [r, c, cell] of payload.cells) {
    const key = posKey(target.row + r, target.col + c)
    const existing = store.cellAt(target.row + r, target.col + c)
    if (mode === 'values') {
      const value = values.get(`${r}:${c}`)
      out.set(key, value === undefined ? (existing?.s === undefined ? null : { s: existing.s }) : { ...(existing?.s === undefined ? {} : { s: existing.s }), v: value })
    } else if (cell.f !== undefined) {
      const { v: _v, e: _e, ...rest } = cell
      out.set(key, { ...rest, f: shiftFormula(cell.f, target.row - payload.origin.top, target.col - payload.origin.left) })
    } else out.set(key, cell)
  }
  return out
}

function textCells(rows: readonly (readonly string[])[], target: { row: number; col: number }, store: SheetStore): Map<number, Cell | null> {
  const out = new Map<number, Cell | null>()
  rows.forEach((line, r) => line.forEach((text, c) => {
    const row = target.row + r
    const col = target.col + c
    out.set(posKey(row, col), parseInput(text, store.state.locale, store.cellAt(row, col)))
  }))
  return out
}

function parsePayload(html: string): ClipPayload | null {
  const raw = internalPayload(html)
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return isPayload(parsed) ? parsed : null
  } catch {
    return null
  }
}

function isPayload(value: unknown): value is ClipPayload {
  return typeof value === 'object' && value !== null && 'rows' in value && 'cols' in value && 'cells' in value && 'origin' in value
}

function targetsFor(range: Range, rows: number, cols: number): { row: number; col: number }[] {
  if (rows === 1 && cols === 1 && (range.bottom > range.top || range.right > range.left)) {
    const out: { row: number; col: number }[] = []
    for (let r = range.top; r <= range.bottom; r++) for (let c = range.left; c <= range.right; c++) out.push({ row: r, col: c })
    return out
  }
  return [{ row: range.top, col: range.left }]
}

function clearedSource(store: SheetStore, changes: ReadonlyMap<number, Cell | null>): { sheetId: string; cells: Map<number, Cell | null> } | null {
  const marching = store.state.marching
  const source = marching?.ranges[0]
  if (!marching || !marching.cut || !source) return null
  const cells = new Map<number, Cell | null>()
  for (let r = source.top; r <= source.bottom; r++) for (let c = source.left; c <= source.right; c++) {
    const key = posKey(r, c)
    if (changes.has(key) && marching.sheetId === store.state.activeId) continue
    const style = store.cellAt(r, c, marching.sheetId)?.s
    cells.set(key, style === undefined ? null : { s: style })
  }
  return { sheetId: marching.sheetId, cells }
}

export function pasteClipboard(store: SheetStore, data: { html: string; text: string }, mode: PasteMode): boolean {
  const range = lastRange(store.state.selection)
  const payload = parsePayload(data.html)
  const rows = payload ? null : data.text !== '' ? parseTsv(data.text) : htmlRows(data.html)
  if (!payload && (!rows || rows.length === 0)) return false
  const height = payload ? payload.rows : rows?.length ?? 1
  const width = payload ? payload.cols : Math.max(1, ...(rows ?? []).map((line) => line.length))
  const changes = new Map<number, Cell | null>()
  for (const target of targetsFor(range, height, width)) {
    const part = payload ? internalCells(payload, target, mode, store) : textCells(rows ?? [], target, store)
    for (const [key, cell] of part) changes.set(key, cell)
  }
  const applied = store.commit(changes)
  const cleared = clearedSource(store, changes)
  if (cleared) {
    store.commit(cleared.cells, true, cleared.sheetId)
    store.set({ marching: null })
  }
  const bottom = range.top + height - 1
  const right = range.left + width - 1
  const wide = height === 1 && width === 1 ? range : { top: range.top, left: range.left, bottom, right }
  store.setSelection({ ranges: [wide], anchor: { row: range.top, col: range.left }, focus: { row: wide.bottom, col: wide.right }, active: { row: range.top, col: range.left } })
  return applied
}

export function markCopied(store: SheetStore, cut: boolean) {
  store.set({ marching: { sheetId: store.state.activeId, ranges: [copyRange(store)], cut } }, true)
}
