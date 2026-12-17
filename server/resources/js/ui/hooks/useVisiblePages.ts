import { useEffect, useRef, useState } from 'react'

export function useVisiblePages(count: number): [ReadonlySet<number>, (node: HTMLElement | null, index: number) => void] {
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]))
  const observer = useRef<IntersectionObserver | null>(null)
  useEffect(() => {
    observer.current = new IntersectionObserver(
      (entries) => {
        setSeen((current) => {
          const next = new Set(current)
          for (const entry of entries) {
            const index = Number(entry.target.getAttribute('data-page-frame'))
            if (entry.isIntersecting) next.add(index)
            else next.delete(index)
          }
          return next
        })
      },
      { rootMargin: '600px 0px' },
    )
    return () => observer.current?.disconnect()
  }, [count])
  return [
    seen,
    (node, index) => {
      if (!node) return
      node.setAttribute('data-page-frame', String(index))
      observer.current?.observe(node)
    },
  ]
}
