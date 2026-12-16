import type { Cell } from '@/types/api'
import type { Computed } from '../calc/protocol'
import type { Value } from './state'

export function fromComputed(entry: Computed): Value {
  return entry[2] === 'e' ? { error: String(entry[3]) } : entry[3]
}

export function sameValue(cell: Cell, value: Value): boolean {
  if (typeof value === 'object') return cell.e === value.error
  if (cell.e) return false
  if (typeof value === 'number' && typeof cell.v === 'number') return Math.abs(value - cell.v) <= 1e-12 * Math.max(1, Math.abs(value))
  return cell.v === value
}

export function withValue(cell: Cell, value: Value): Cell {
  const { v: _v, e: _e, ...rest } = cell
  return typeof value === 'object' ? { ...rest, e: value.error } : { ...rest, v: value }
}
