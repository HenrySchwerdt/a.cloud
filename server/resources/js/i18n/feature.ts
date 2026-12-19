import { interpolate, useLocale, type Locale } from './index'

type Params = Record<string, string | number>

export type PluralKeyOf<K extends string> = {
  [P in K]: P extends `${infer Base}.other` ? Base : never
}[K]

export type FeatureTranslator<K extends string> = {
  (key: K, params?: Params): string
  plural: (base: PluralKeyOf<K>, count: number, params?: Params) => string
  by: (key: string, params?: Params) => string
  locale: Locale
}

const pluralRules = new Map<Locale, Intl.PluralRules>()

function pluralRule(locale: Locale): Intl.PluralRules {
  const cached = pluralRules.get(locale)
  if (cached) return cached
  const created = new Intl.PluralRules(locale)
  pluralRules.set(locale, created)
  return created
}

export function createFeatureTranslator<K extends string>(catalogues: Record<Locale, Record<K, string>>) {
  const cache = new Map<Locale, FeatureTranslator<K>>()
  const forLocale = (locale: Locale): FeatureTranslator<K> => {
    const cached = cache.get(locale)
    if (cached) return cached
    const table: Record<string, string> = catalogues[locale]
    const translate = (key: K, params?: Params) => interpolate(table[key] ?? key, params, locale)
    const plural = (base: PluralKeyOf<K>, count: number, params?: Params) => {
      const category = pluralRule(locale).select(count) === 'one' ? 'one' : 'other'
      return interpolate(table[`${base}.${category}`] ?? base, { n: count, ...params }, locale)
    }
    const by = (key: string, params?: Params) => interpolate(table[key] ?? key, params, locale)
    const created = Object.assign(translate, { plural, by, locale })
    cache.set(locale, created)
    return created
  }
  const useFeatureT = (): FeatureTranslator<K> => forLocale(useLocale())
  return { forLocale, useFeatureT }
}
