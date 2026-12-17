import { useEffect, useState, useSyncExternalStore } from 'react'
import type { EngineSession } from '@/ui/editor/engine/session'

export function useSessionWindow<T, E>(session: EngineSession, query: object, guard: (value: unknown) => value is T, empty: E, keepStale = false): T | E {
  useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion)
  const key = JSON.stringify(query)
  useEffect(() => {
    void session.window(JSON.parse(key))
  }, [session, key])
  const [last, setLast] = useState<T | null>(null)
  const found = session.lastWindow(query)
  if (guard(found)) {
    if (keepStale && found !== last) setLast(found)
    return found
  }
  return keepStale && last !== null ? last : empty
}
