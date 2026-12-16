import { useLayoutEffect, type RefObject } from 'react'

type Rect = { left: number; top: number; width: number; height: number }

export function useRevealRect(ref: RefObject<HTMLElement | null>, { left, top, width, height }: Rect, insetLeft: number, insetTop: number) {
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const reveal = () => {
      const viewportWidth = Math.max(width, node.clientWidth - insetLeft)
      const viewportHeight = Math.max(height, node.clientHeight - insetTop)
      node.scrollLeft = Math.max(left + width - viewportWidth, Math.min(left, node.scrollLeft))
      node.scrollTop = Math.max(top + height - viewportHeight, Math.min(top, node.scrollTop))
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, left, top, width, height, insetLeft, insetTop])
}
