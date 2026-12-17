import { useSyncExternalStore } from 'react'
import type { SlidesStore } from '../engine/SlidesStore'
import type { SlidesState } from '../engine/state'

export function useSlides<T>(store: SlidesStore, select: (state: SlidesState) => T): T {
  const read = () => select(store.getState())
  return useSyncExternalStore(store.subscribe, read, read)
}
