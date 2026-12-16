import { useEffect, useEffectEvent } from 'react'

export function useWhenVisible(active: boolean, key: string, run: () => void): void {
  const act = useEffectEvent(run)
  useEffect(() => {
    if (active && document.visibilityState === 'visible') act()
  }, [active, key])
}
