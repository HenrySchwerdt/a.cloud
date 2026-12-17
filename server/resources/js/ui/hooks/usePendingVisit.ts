import { useEffect, useState } from 'react'
import { router } from '@inertiajs/react'

export function usePendingVisit(): string | null {
  const [pending, setPending] = useState<string | null>(null)
  useEffect(() => {
    const stopStart = router.on('start', (event) => {
      const visit = event.detail.visit
      const partial = visit.only.length > 0 || visit.except.length > 0
      setPending(visit.method === 'get' && !visit.prefetch && !visit.async && !partial ? visit.url.pathname : null)
    })
    const stopFinish = router.on('finish', () => setPending(null))
    return () => {
      stopStart()
      stopFinish()
    }
  }, [])
  return pending
}
