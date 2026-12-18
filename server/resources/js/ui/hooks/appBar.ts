import { useEffect, useSyncExternalStore } from 'react'
import type { LucideIcon } from '../Icon'

export type AppPrimary = { label: string; icon: LucideIcon; disabled?: boolean; run: () => void }

type Bar = { primary: AppPrimary | null; settings: (() => void) | null }

const EMPTY: Bar = { primary: null, settings: null }
let bar: Bar = EMPTY
const listeners = new Set<() => void>()

function publish(change: Partial<Bar>): void {
  bar = { ...bar, ...change }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAppPrimary(primary: AppPrimary | null): void {
  useEffect(() => {
    publish({ primary })
    return () => publish({ primary: null })
  }, [primary])
}

export function useAppSettings(settings: (() => void) | null): void {
  useEffect(() => {
    publish({ settings })
    return () => publish({ settings: null })
  }, [settings])
}

export function useAppBar(): Bar {
  return useSyncExternalStore(
    subscribe,
    () => bar,
    () => EMPTY,
  )
}
