import { useEffect, useState, type RefObject } from 'react'

export function useAbove(ref: RefObject<HTMLElement | null>, selector: string | null, version: string): boolean {
  const [above, setAbove] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element || selector === null) return
    const check = () => {
      const target = element.querySelector<HTMLElement>(selector)
      setAbove(target !== null && target.getBoundingClientRect().top < element.getBoundingClientRect().top)
    }
    check()
    element.addEventListener('scroll', check, { passive: true })
    return () => element.removeEventListener('scroll', check)
  }, [ref, selector, version])
  return selector === null ? false : above
}

export function revealIn(ref: RefObject<HTMLElement | null>, selector: string): void {
  ref.current?.querySelector(selector)?.scrollIntoView({ block: 'center' })
}

export function revealMessage(id: string): void {
  document.querySelector(`[data-message="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' })
}
