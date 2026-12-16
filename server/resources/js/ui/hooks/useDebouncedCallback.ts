import { useRef } from 'react'
import { later } from '../timers'

export function useDebouncedCallback<Args extends unknown[]>(run: (...args: Args) => void, ms: number): (...args: Args) => void {
  const cancel = useRef<(() => void) | null>(null)
  return (...args: Args) => {
    cancel.current?.()
    cancel.current = later(() => run(...args), ms)
  }
}
