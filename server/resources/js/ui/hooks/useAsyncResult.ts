import { useEffect, useEffectEvent, useState } from 'react'
import { later } from '../timers'

const MAX_CACHE = 32

export function useAsyncResult<T>(key: string | null, load: (key: string, signal: AbortSignal) => Promise<T>, empty: T, delay = 120): T {
  const [state, setState] = useState<{ last: { key: string; value: T } | null; cache: Map<string, T> }>(() => ({ last: null, cache: new Map() }))
  const cached = key !== null && state.cache.has(key)
  const run = useEffectEvent(load)
  useEffect(() => {
    if (key === null || cached) return undefined
    const controller = new AbortController()
    const cancel = later(() => {
      run(key, controller.signal).then(
        (value) => {
          if (controller.signal.aborted) return
          setState((prev) => {
            const next = new Map(prev.cache)
            if (next.size >= MAX_CACHE) {
              const first = next.keys().next().value
              if (first !== undefined) next.delete(first)
            }
            next.set(key, value)
            return { last: { key, value }, cache: next }
          })
        },
        () => undefined,
      )
    }, delay)
    return () => {
      controller.abort()
      cancel()
    }
  }, [key, delay, cached])
  if (key === null) return empty
  const hit = state.cache.get(key)
  if (hit !== undefined) return hit
  return state.last ? state.last.value : empty
}
