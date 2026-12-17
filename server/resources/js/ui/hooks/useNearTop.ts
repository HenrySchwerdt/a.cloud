import { useEffect, useEffectEvent, type RefObject } from 'react'

const TOP_PX = 48

export function useNearTop(ref: RefObject<HTMLElement | null>, active: boolean, load: () => void): void {
  const run = useEffectEvent(load)
  useEffect(() => {
    const element = ref.current
    if (!element || !active) return
    const check = () => {
      if (element.scrollTop < TOP_PX && element.scrollHeight > element.clientHeight) run()
    }
    element.addEventListener('scroll', check, { passive: true })
    return () => element.removeEventListener('scroll', check)
  }, [ref, active])
}
