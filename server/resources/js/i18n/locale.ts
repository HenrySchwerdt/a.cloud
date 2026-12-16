import { browserLanguage, readStored, setDocumentLanguage, useStoredValue, writeStored } from '@/ui/hooks/useStoredValue'
import { detectLocale, type Locale } from './detect'

export type { Locale }
export const LOCALES: readonly Locale[] = ['en', 'de']
const STORAGE_KEY = 'acloud.locale'

export function getLocale(): Locale {
  return detectLocale(readStored(STORAGE_KEY), browserLanguage())
}

export function setLocale(next: Locale): void {
  writeStored(STORAGE_KEY, next)
  setDocumentLanguage(next)
}

export function useLocale(): Locale {
  const stored = useStoredValue(STORAGE_KEY, '')
  return detectLocale(stored || null, browserLanguage())
}
