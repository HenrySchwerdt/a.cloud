import { useEffect, useState } from 'react'
import { later } from '../timers'

const TICK_MS = 1000

export function formatCallDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${pad(minutes)}:${pad(secs)}`
}

export function useCallTimer(startedAt: number | null): string {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (startedAt === null) return
    let cancel: () => void = () => undefined
    const tick = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))
      cancel = later(tick, TICK_MS)
    }
    tick()
    return () => cancel()
  }, [startedAt])
  return startedAt === null ? '00:00' : formatCallDuration(elapsed)
}
