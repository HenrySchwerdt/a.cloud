import { keyCol, keyRow } from './addr'
import { valueIn, type Computed } from './read'
import { clampRange, type Selection } from './selection'
import type { SheetData } from './sheetData'

export type Summary = { sum: number; average: number; count: number; numbers: number; min: number; max: number }

export function summarize(selection: Selection, data: SheetData, computed: Computed): Summary {
  const dims = { rows: data.rowCount, cols: data.colCount }
  const seen = new Set<number>()
  const out = { sum: 0, count: 0, numbers: 0, min: Infinity, max: -Infinity }
  const visit = (row: number, col: number) => {
    const key = row * 16384 + col
    if (seen.has(key)) return
    seen.add(key)
    const value = valueIn(data, computed, row, col)
    if (value === null || value === '') return
    out.count += 1
    if (typeof value !== 'number') return
    out.numbers += 1
    out.sum += value
    out.min = Math.min(out.min, value)
    out.max = Math.max(out.max, value)
  }
  for (const range of selection.ranges) {
    const clamped = clampRange(range, dims)
    const area = (clamped.bottom - clamped.top + 1) * (clamped.right - clamped.left + 1)
    if (area <= data.cells.size) {
      for (let r = clamped.top; r <= clamped.bottom; r++) for (let c = clamped.left; c <= clamped.right; c++) visit(r, c)
      continue
    }
    for (const key of data.cells.keys()) {
      const row = keyRow(key)
      const col = keyCol(key)
      if (row >= clamped.top && row <= clamped.bottom && col >= clamped.left && col <= clamped.right) visit(row, col)
    }
  }
  return { sum: out.sum, count: out.count, numbers: out.numbers, min: out.min, max: out.max, average: out.numbers ? out.sum / out.numbers : 0 }
}
