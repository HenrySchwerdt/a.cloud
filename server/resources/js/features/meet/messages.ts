import { deMeet } from '@/i18n/de/meet'
import { enMeet } from '@/i18n/en/meet'
import { interpolate, useLocale, type Locale } from '@/i18n'

type Params = Record<string, string | number>
export type MeetKey = keyof typeof enMeet
type PluralBase = { [K in MeetKey]: K extends `${infer Base}.other` ? Base : never }[MeetKey]

export type MeetTranslator = {
  (key: MeetKey, params?: Params): string
  plural: (base: PluralBase, count: number, params?: Params) => string
  locale: Locale
}

const catalogues: Record<Locale, Record<MeetKey, string>> = { en: enMeet, de: deMeet }

export function meetTranslator(locale: Locale): MeetTranslator {
  const table: Record<string, string> = catalogues[locale]
  const translate = (key: MeetKey, params?: Params) => interpolate(table[key] ?? key, params, locale)
  const plural = (base: PluralBase, count: number, params?: Params) => {
    const category = new Intl.PluralRules(locale).select(count) === 'one' ? 'one' : 'other'
    return interpolate(table[`${base}.${category}`] ?? base, { n: count, ...params }, locale)
  }
  return Object.assign(translate, { plural, locale })
}

export function useMeetT(): MeetTranslator {
  return meetTranslator(useLocale())
}
