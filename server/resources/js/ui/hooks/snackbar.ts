import { useSyncExternalStore } from 'react'
import { later } from '../timers'

export type SnackbarItem = {
  id: number
  message: string
  tone: 'neutral' | 'error'
  action?: { label: string; run: () => void }
}

type Options = { action?: SnackbarItem['action']; tone?: SnackbarItem['tone']; durationMs?: number }

let current: SnackbarItem | null = null
let nextId = 1
let cancelTimer: (() => void) | null = null
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((listener) => listener())
}

export function dismissSnackbar(id?: number): void {
  if (id !== undefined && current?.id !== id) return
  cancelTimer?.()
  cancelTimer = null
  current = null
  emit()
}

export function notify(message: string, options: Options = {}): void {
  cancelTimer?.()
  const item: SnackbarItem = { id: nextId++, message, tone: options.tone ?? 'neutral', action: options.action }
  current = item
  cancelTimer = later(() => dismissSnackbar(item.id), options.durationMs ?? (options.action ? 8000 : 5000))
  emit()
}

export function notifyError(message: string): void {
  notify(message, { tone: 'error', durationMs: 8000 })
}

export function useSnackbar(): SnackbarItem | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => null,
  )
}
