import { useSyncExternalStore } from 'react'

export type Handoff<Payload> = { leave: (payload: Payload) => void; take: () => Payload | null; useWaiting: () => boolean }

export function handoff<Payload>(): Handoff<Payload> {
  let waiting: Payload | null = null
  const listeners = new Set<() => void>()
  const set = (next: Payload | null) => {
    waiting = next
    listeners.forEach((listener) => listener())
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  return {
    leave: set,
    take: () => {
      const payload = waiting
      if (payload !== null) set(null)
      return payload
    },
    useWaiting: () =>
      useSyncExternalStore(
        subscribe,
        () => waiting !== null,
        () => false,
      ),
  }
}

export function currentPath(): string {
  return window.location.pathname
}
