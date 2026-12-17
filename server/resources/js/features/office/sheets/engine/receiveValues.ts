import type { Cell } from '@/types/api'
import type { Computed } from '../calc/protocol'
import { fromComputed, sameValue, withValue } from './computedValues'
import { setCells } from './sheetData'
import type { SheetStore } from './SheetStore'
import type { Value } from './state'

export function receiveValues(store: SheetStore, sheetIndex: number, cells: readonly Computed[]) {
  const { state } = store
  const sheetId = state.sheets[sheetIndex]?.id
  const data = sheetId ? state.data.get(sheetId) : undefined
  if (!sheetId || !data) return
  const values = new Map<number, Value>()
  const patch = new Map<number, Cell | null>()
  for (const entry of cells) {
    const key = entry[0] * 16384 + entry[1]
    const value = fromComputed(entry)
    values.set(key, value)
    const cell = data.cells.get(key)
    if (cell && cell.f !== undefined && !sameValue(cell, value)) patch.set(key, withValue(cell, value))
  }
  const nextData = patch.size ? setCells(data, patch) : data
  store.set({ computed: new Map(state.computed).set(sheetId, store.computedOf(sheetId).with(values)), data: patch.size ? new Map(state.data).set(sheetId, nextData) : state.data }, !patch.size)
  if (patch.size) store.emit(sheetId, nextData, patch)
}
