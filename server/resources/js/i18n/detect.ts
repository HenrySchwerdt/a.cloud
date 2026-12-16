export type Locale = 'en' | 'de'

export function detectLocale(stored: string | null, browser: string): Locale {
  if (stored === 'en' || stored === 'de') return stored
  return browser.toLowerCase().startsWith('de') ? 'de' : 'en'
}
