import { useEffect, useEffectEvent } from 'react'

export function useDocumentListener<K extends keyof DocumentEventMap>(
  type: K,
  handler: (event: DocumentEventMap[K]) => void,
  enabled = true,
): void {
  const onEvent = useEffectEvent(handler)
  useEffect(() => {
    if (!enabled) return
    const listener = (event: DocumentEventMap[K]) => onEvent(event)
    document.addEventListener(type, listener)
    return () => document.removeEventListener(type, listener)
  }, [type, enabled])
}

export function useWindowListener<K extends keyof WindowEventMap>(
  type: K,
  handler: (event: WindowEventMap[K]) => void,
  enabled = true,
): void {
  const onEvent = useEffectEvent(handler)
  useEffect(() => {
    if (!enabled) return
    const listener = (event: WindowEventMap[K]) => onEvent(event)
    window.addEventListener(type, listener)
    return () => window.removeEventListener(type, listener)
  }, [type, enabled])
}
