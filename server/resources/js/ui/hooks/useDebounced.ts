import { useEffect, useState } from 'react'
import { later } from '../timers'

export function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => later(() => setDebounced(value), ms), [value, ms])
  return debounced
}
