import { useState } from 'react'
import { router } from '@inertiajs/react'
import { useEffect } from 'react'

export function useNavigating(): boolean {
  const [active, setActive] = useState(false)
  useEffect(() => {
    const stopStart = router.on('start', (event) => setActive(!event.detail.visit.prefetch && !event.detail.visit.async))
    const stopFinish = router.on('finish', () => setActive(false))
    return () => {
      stopStart()
      stopFinish()
    }
  }, [])
  return active
}
