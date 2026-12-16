import { useEffect, useEffectEvent } from 'react'

export function useNearEnd(active: boolean, load: () => void, version: number): void {
  const run = useEffectEvent(load)
  useEffect(() => {
    if (active) run()
  }, [active, version])
}
