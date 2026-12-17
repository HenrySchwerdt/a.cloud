import { router } from '@inertiajs/react'
import { useEffect, useSyncExternalStore } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
const STORAGE_KEY = 'acloud.theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

function readPreference(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

let preference: ThemePreference = readPreference()
const listeners = new Set<() => void>()

export function resolveTheme(pref: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (pref === 'system') return systemDark ? 'dark' : 'light'
  return pref
}

export function resolvedTheme(): ResolvedTheme {
  return resolveTheme(preference, matchMedia(DARK_QUERY).matches)
}

function apply(): void {
  const resolved = resolvedTheme()
  document.documentElement.dataset.theme = resolved
  document.documentElement.classList.toggle('dark', resolved === 'dark')
  listeners.forEach((listener) => listener())
}

matchMedia(DARK_QUERY).addEventListener('change', apply)

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setThemePreference(next: ThemePreference): void {
  preference = next
  if (next === 'system') localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, next)
  apply()
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribeTheme, () => preference, () => 'system')
}

export function chooseTheme(next: ThemePreference): void {
  setThemePreference(next)
  router.put('/account/theme', { theme: next }, { preserveScroll: true, preserveState: true, only: ['preferences'] })
}

export function useAccountTheme(stored: string | undefined): void {
  useEffect(() => {
    if ((stored === 'system' || stored === 'light' || stored === 'dark') && stored !== preference) setThemePreference(stored)
  }, [stored])
}
