import { useEffect, useState, useSyncExternalStore } from 'react'
import type { EngineSession } from '../editor/engine/session'

export function useEngineWindow<T>(session: EngineSession, query: unknown, accept: (value: unknown) => value is T): T | null {
  useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion)
  const key = JSON.stringify(query)
  useEffect(() => {
    const asked: unknown = JSON.parse(key)
    void session.window(asked)
    return () => session.forgetWindow(asked)
  }, [session, key])
  const found = session.lastWindow(query)
  const [shown, setShown] = useState<T | null>(null)
  if (accept(found) && found !== shown) setShown(found)
  return accept(found) ? found : shown
}
