import { useSyncExternalStore } from 'react'
import { subscribeTheme, resolvedTheme, type ResolvedTheme } from './theme'

export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribeTheme, resolvedTheme, () => 'light')
}
