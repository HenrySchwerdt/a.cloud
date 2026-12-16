import { useEffect, useSyncExternalStore } from 'react'
import type { MenuEntry } from '../Menu'

let contributions: ReadonlyMap<string, readonly MenuEntry[]> = new Map()
const listeners = new Set<() => void>()

function publish(next: ReadonlyMap<string, readonly MenuEntry[]>): void {
  contributions = next
  listeners.forEach((listener) => listener())
}

export function useContributeNewEntries(source: string, entries: readonly MenuEntry[]): void {
  useEffect(() => {
    publish(new Map(contributions).set(source, entries))
    return () => {
      const next = new Map(contributions)
      next.delete(source)
      publish(next)
    }
  }, [source, entries])
}

export function useContributedNewEntries(): readonly MenuEntry[] {
  const all = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => contributions,
    () => contributions,
  )
  return [...all.values()].flat()
}
