import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

const NEAR_PX = 80

export function useStickToBottom(ref: RefObject<HTMLElement | null>, changed: string | number): void {
  const stuck = useRef(true)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const track = () => {
      stuck.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_PX
    }
    const settle = () => {
      if (stuck.current) element.scrollTop = element.scrollHeight
    }
    element.addEventListener('scroll', track, { passive: true })
    element.addEventListener('load', settle, true)
    return () => {
      element.removeEventListener('scroll', track)
      element.removeEventListener('load', settle, true)
    }
  }, [ref])
  useLayoutEffect(() => {
    const element = ref.current
    if (element && stuck.current) element.scrollTop = element.scrollHeight
  }, [ref, changed])
}
