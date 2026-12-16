import { useSyncExternalStore } from 'react'

const MINUTE = 60

function subscribe(): () => void {
  return () => undefined
}

function snapshot(): number {
  return Math.floor(Date.now() / 1000 / MINUTE) * MINUTE
}

export function useNowSeconds(): number {
  return useSyncExternalStore(subscribe, snapshot, () => 0)
}
