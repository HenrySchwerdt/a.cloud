import { useSyncExternalStore } from 'react'
import type { FileEntry } from '@/types/api'
import type { EntryUpdate } from './propsPatch'

export type Paged = { key: string; entries: FileEntry[]; next: string | null; whole: boolean }

let current: Paged | null = null
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((listener) => listener())
}

export function setPaged(next: Paged | null): void {
  current = next
  emit()
}

export function appendPaged(key: string, entries: readonly FileEntry[], next: string | null): void {
  if (!current || current.key !== key) return
  const known = new Set(current.entries.map((entry) => entry.id))
  current = { ...current, entries: [...current.entries, ...entries.filter((entry) => !known.has(entry.id))], next }
  emit()
}

export function patchPaged(ids: ReadonlySet<number>, update: EntryUpdate): () => void {
  const before = current
  if (!before || before.entries.every((entry) => !ids.has(entry.id))) return () => undefined
  current = { ...before, entries: before.entries.flatMap((entry) => (ids.has(entry.id) ? (update(entry) ?? []) : [entry])) }
  emit()
  return () => {
    if (current?.key !== before.key) return
    const restored = new Map(before.entries.map((entry) => [entry.id, entry]))
    const have = new Set(current.entries.map((entry) => entry.id))
    const missing = before.entries.filter((entry) => ids.has(entry.id) && !have.has(entry.id))
    current = { ...current, entries: [...current.entries.map((entry) => (ids.has(entry.id) ? (restored.get(entry.id) ?? entry) : entry)), ...missing] }
    emit()
  }
}

export function usePaged(): Paged | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => null,
  )
}

export function peekPaged(): Paged | null {
  return current
}
