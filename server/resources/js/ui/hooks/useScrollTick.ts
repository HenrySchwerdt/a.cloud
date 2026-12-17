import { useSyncExternalStore } from 'react'
import { useInitial } from './useInitial'

export function useScrollTick(find: () => Element | null): number {
  const store = useInitial({ ticks: 0 })
  const subscribe = (notify: () => void) => {
    const element = find()
    if (!element) return () => undefined
    const onScroll = () => {
      store.ticks += 1
      notify()
    }
    element.addEventListener('scroll', onScroll, { passive: true })
    return () => element.removeEventListener('scroll', onScroll)
  }
  return useSyncExternalStore(subscribe, () => store.ticks)
}
