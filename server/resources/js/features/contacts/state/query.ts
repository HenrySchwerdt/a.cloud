import { useSyncExternalStore } from 'react'

let current = ''
const listeners = new Set<() => void>()

export function setSearchText(text: string): void {
  if (text === current) return
  current = text
  listeners.forEach((listener) => listener())
}

export function useSearchText(): string {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => '',
  )
}
