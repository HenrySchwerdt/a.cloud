export const MAX_COLUMNS = 16384
export const MAX_ROWS = 1048576

export type Pos = { row: number; col: number }
export type Range = { top: number; left: number; bottom: number; right: number }

export function columnLabel(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const rest = (n - 1) % 26
    out = String.fromCharCode(65 + rest) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

export function columnIndex(label: string): number {
  let n = 0
  for (const ch of label.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

export function posKey(row: number, col: number): number {
  return row * MAX_COLUMNS + col
}

export function keyRow(key: number): number {
  return Math.floor(key / MAX_COLUMNS)
}

export function keyCol(key: number): number {
  return key % MAX_COLUMNS
}

export function refLabel(row: number, col: number): string {
  return `${columnLabel(col)}${row + 1}`
}

export function rangeLabel(range: Range): string {
  const a = refLabel(range.top, range.left)
  if (range.top === range.bottom && range.left === range.right) return a
  return `${a}:${refLabel(range.bottom, range.right)}`
}

const CELL = /^\$?([A-Za-z]{1,3})\$?(\d{1,7})$/

export function parseCellRef(text: string): Pos | null {
  const match = CELL.exec(text.trim())
  if (!match) return null
  const col = columnIndex(match[1] ?? '')
  const row = Number(match[2]) - 1
  if (col < 0 || col >= MAX_COLUMNS || row < 0 || row >= MAX_ROWS) return null
  return { row, col }
}

export function parseRangeRef(text: string): Range | null {
  const trimmed = text.trim()
  const colonAt = trimmed.indexOf(':')
  if (colonAt < 0) {
    const cell = parseCellRef(trimmed)
    return cell ? { top: cell.row, bottom: cell.row, left: cell.col, right: cell.col } : null
  }
  const first = parseCellRef(trimmed.slice(0, colonAt))
  const second = parseCellRef(trimmed.slice(colonAt + 1))
  if (first && second) return normalizeRange(first, second)
  const cols = /^([A-Za-z]{1,3}):([A-Za-z]{1,3})$/.exec(trimmed)
  if (cols) return { top: 0, bottom: MAX_ROWS - 1, left: Math.min(columnIndex(cols[1] ?? ''), columnIndex(cols[2] ?? '')), right: Math.max(columnIndex(cols[1] ?? ''), columnIndex(cols[2] ?? '')) }
  const rows = /^(\d+):(\d+)$/.exec(trimmed)
  if (rows) return { left: 0, right: MAX_COLUMNS - 1, top: Math.min(Number(rows[1]), Number(rows[2])) - 1, bottom: Math.max(Number(rows[1]), Number(rows[2])) - 1 }
  return null
}

export function normalizeRange(a: Pos, b: Pos): Range {
  return { top: Math.min(a.row, b.row), bottom: Math.max(a.row, b.row), left: Math.min(a.col, b.col), right: Math.max(a.col, b.col) }
}

export function rangeSize(range: Range): { rows: number; cols: number } {
  return { rows: range.bottom - range.top + 1, cols: range.right - range.left + 1 }
}

export function rangeContains(range: Range, row: number, col: number): boolean {
  return row >= range.top && row <= range.bottom && col >= range.left && col <= range.right
}
