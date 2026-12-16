import type { Cell } from '@/types/api'
import { keyCol, keyRow, posKey, type Range } from './addr'
import { fillCells } from './fill'
import { clampRange, lastRange } from './selection'
import type { SheetStore } from './SheetStore'

function eachCell(store: SheetStore, ranges: readonly Range[], visit: (row: number, col: number) => void) {
  const data = store.sheet()
  for (const range of ranges) {
    const clamped = clampRange(range, { rows: data.rowCount, cols: data.colCount })
    const area = (clamped.bottom - clamped.top + 1) * (clamped.right - clamped.left + 1)
    if (area > data.cells.size * 2 + 1000) {
      for (const key of data.cells.keys()) {
        const row = keyRow(key)
        const col = keyCol(key)
        if (row >= clamped.top && row <= clamped.bottom && col >= clamped.left && col <= clamped.right) visit(row, col)
      }
    } else for (let r = clamped.top; r <= clamped.bottom; r++) for (let c = clamped.left; c <= clamped.right; c++) visit(r, c)
  }
}

export function clearContents(store: SheetStore) {
  const changes = new Map<number, Cell | null>()
  eachCell(store, store.state.selection.ranges, (row, col) => {
    const cell = store.cellAt(row, col)
    if (!cell) return
    changes.set(posKey(row, col), cell.s === undefined ? null : { s: cell.s })
  })
  store.commit(changes)
}

export function fillSelection(store: SheetStore, direction: 'down' | 'right') {
  const range = lastRange(store.state.selection)
  const data = store.sheet()
  const clamped = clampRange(range, { rows: data.rowCount, cols: data.colCount })
  const single = direction === 'down' ? clamped.top === clamped.bottom : clamped.left === clamped.right
  if (single) return
  const source: Range = direction === 'down' ? { ...clamped, bottom: clamped.top } : { ...clamped, right: clamped.left }
  store.commit(fillCells((row, col) => store.cellAt(row, col), source, clamped, true))
}
