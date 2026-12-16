import { useEffect, useEffectEvent, useState } from 'react'
import { later } from '../timers'

export function useAsyncResult<T>(key: string | null, load: (key: string) => Promise<T>, empty: T, delay = 120): T {
  const [result, setResult] = useState<{ key: string; value: T } | null>(null)
  const run = useEffectEvent(load)
  useEffect(() => {
    if (key === null) return undefined
    let current = true
    const cancel = later(() => {
      run(key).then(
        (value) => {
          if (current) setResult({ key, value })
        },
        () => undefined,
      )
    }, delay)
    return () => {
      current = false
      cancel()
    }
  }, [key, delay])
  return result ? result.value : empty
}
