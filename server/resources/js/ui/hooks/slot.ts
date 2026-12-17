import { useSyncExternalStore } from 'react'

export const NAV_SLOT = 'nav'
export const BAR_SLOT = 'bar'

const targets = new Map<string, HTMLElement>()
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((listener) => listener())
}

export function slotTarget(name: string): (element: HTMLElement | null) => void {
  return (element) => {
    if (element) targets.set(name, element)
    else targets.delete(name)
    emit()
  }
}

export function useSlot(name: string): HTMLElement | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => targets.get(name) ?? null,
    () => null,
  )
}

let navCloser: (() => void) | null = null

export function setNavCloser(close: (() => void) | null): void {
  navCloser = close
}

export function closeNav(): void {
  navCloser?.()
}
