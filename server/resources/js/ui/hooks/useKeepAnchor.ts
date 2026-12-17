import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

type Anchor = { id: string; offset: number }

function measure(container: HTMLElement): Anchor | null {
  const top = container.getBoundingClientRect().top
  for (const element of container.querySelectorAll<HTMLElement>('[data-message]')) {
    const offset = element.getBoundingClientRect().top - top
    if (offset >= 0) return { id: element.dataset.message ?? '', offset }
  }
  return null
}

export function useKeepAnchor(ref: RefObject<HTMLElement | null>, firstKey: string): void {
  const anchor = useRef<Anchor | null>(null)
  const first = useRef(firstKey)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const track = () => {
      anchor.current = measure(element)
    }
    track()
    element.addEventListener('scroll', track, { passive: true })
    return () => element.removeEventListener('scroll', track)
  }, [ref])
  useLayoutEffect(() => {
    const element = ref.current
    const kept = anchor.current
    if (!element || first.current === firstKey) return
    first.current = firstKey
    if (!kept) return
    const target = [...element.querySelectorAll<HTMLElement>('[data-message]')].find((candidate) => candidate.dataset.message === kept.id)
    if (!target) return
    element.scrollTop += target.getBoundingClientRect().top - element.getBoundingClientRect().top - kept.offset
  }, [ref, firstKey])
}
