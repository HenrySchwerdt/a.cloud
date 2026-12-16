import { useSyncExternalStore } from 'react'
import type { SheetStore } from '../engine/SheetStore'
import type { SheetsState } from '../engine/state'

export function useSheet<T>(store: SheetStore, select: (state: SheetsState) => T): T {
  const read = () => select(store.getState())
  return useSyncExternalStore(store.subscribe, read, read)
}
