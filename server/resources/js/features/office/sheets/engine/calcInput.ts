import type { Cell } from '@/types/api'
import type { Input } from '../calc/protocol'
import { keyCol, keyRow } from './addr'

export function toInput(key: number, cell: Cell): Input | null {
  const row = keyRow(key)
  const col = keyCol(key)
  if (cell.f !== undefined) return [row, col, 'f', cell.f]
  if (typeof cell.v === 'number') return [row, col, 'n', cell.v]
  if (typeof cell.v === 'boolean') return [row, col, 'b', cell.v]
  if (typeof cell.v === 'string' && cell.v !== '') return [row, col, 's', cell.v]
  return null
}
