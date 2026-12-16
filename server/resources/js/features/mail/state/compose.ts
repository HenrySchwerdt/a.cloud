import { useSyncExternalStore } from 'react'
import type { ComposeInit } from '../model/compose'

type State = { init: ComposeInit; large: boolean; minimized: boolean } | null

let current: State = null
const listeners = new Set<() => void>()

function publish(next: State): void {
  current = next
  listeners.forEach((listener) => listener())
}

export function openCompose(init: ComposeInit): void {
  publish({ init, large: false, minimized: false })
}

export function closeCompose(): void {
  publish(null)
}

export function toggleLarge(): void {
  if (current) publish({ ...current, large: !current.large, minimized: false })
}

export function toggleMinimized(): void {
  if (current) publish({ ...current, minimized: !current.minimized, large: false })
}

export function useCompose(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => null,
  )
}
