import { columnLabel, posKey } from './addr'
import { beginEdit } from './editing'
import { toDisplay } from './formula'
import { lastRange } from './selection'
import type { SheetStore } from './SheetStore'

export type Aggregate = 'SUM' | 'AVERAGE' | 'COUNT' | 'MAX' | 'MIN'

export function insertAggregate(store: SheetStore, fn: Aggregate) {
  const range = lastRange(store.state.selection)
  const data = store.sheet()
  const multi = range.top !== range.bottom || range.left !== range.right
  if (multi) {
    const row = Math.min(range.bottom + 1, data.rowCount - 1)
    const cells = new Map<number, { f: string }>()
    for (let c = range.left; c <= Math.min(range.right, data.colCount - 1); c++) {
      const label = columnLabel(c)
      cells.set(posKey(row, c), { f: `${fn}(${label}${range.top + 1}:${label}${range.bottom + 1})` })
    }
    store.commit(cells)
    return
  }
  const { row, col } = store.state.selection.active
  let top = row
  while (top > 0 && typeof store.valueAt(top - 1, col) === 'number') top -= 1
  if (top < row) {
    const label = columnLabel(col)
    store.commit(new Map([[posKey(row, col), { f: `${fn}(${label}${top + 1}:${label}${row})` }]]))
    return
  }
  const name = toDisplay(`${fn}(`, store.state.locale)
  beginEdit(store, { source: 'cell', mode: 'edit', text: `=${name}` })
}
