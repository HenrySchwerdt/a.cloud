import { useEffect, useEffectEvent } from 'react'

export type HotkeyEvent = KeyboardEvent

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
}

export function useHotkeys(handler: (event: HotkeyEvent) => void, enabled = true): void {
  const onKey = useEffectEvent(handler)
  useEffect(() => {
    if (!enabled) return
    const listener = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return
      if (isTypingTarget(event.target)) return
      onKey(event)
    }
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [enabled])
}
