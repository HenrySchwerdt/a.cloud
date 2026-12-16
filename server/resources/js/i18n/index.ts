import { de, en, type MessageKey, type PluralKey } from './messages'
import { formatterFor, type Formatter } from './format'
import { getLocale, useLocale, type Locale } from './locale'

export { LOCALES, setLocale, useLocale, type Locale } from './locale'
export type { MessageKey, PluralKey } from './messages'
export type { Formatter } from './format'
export { toApiTime, toDate } from './format'

type Params = Record<string, string | number>

const catalogues: Record<Locale, Record<MessageKey, string>> = { en, de }

export function interpolate(template: string, params: Params | undefined, locale: Locale): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params[name]
    if (value === undefined) return `{${name}}`
    return typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value
  })
}

export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  return interpolate(catalogues[locale][key], params, locale)
}

export function translatePlural(locale: Locale, base: PluralKey, count: number, params?: Params): string {
  const category = new Intl.PluralRules(locale).select(count)
  const table = catalogues[locale]
  const template = category === 'one' ? table[`${base}.one`] : table[`${base}.other`]
  return interpolate(template, { n: count, ...params }, locale)
}

export type Translator = {
  (key: MessageKey, params?: Params): string
  plural: (base: PluralKey, count: number, params?: Params) => string
}

export function translatorFor(locale: Locale): Translator {
  return Object.assign((key: MessageKey, params?: Params) => translate(locale, key, params), {
    plural: (base: PluralKey, count: number, params?: Params) => translatePlural(locale, base, count, params),
  })
}

export function useT(): Translator {
  return translatorFor(useLocale())
}

export function useFormat(): Formatter {
  return formatterFor(useLocale())
}

export function tNow(key: MessageKey, params?: Params): string {
  return translate(getLocale(), key, params)
}

export function tNowPlural(base: PluralKey, count: number, params?: Params): string {
  return translatePlural(getLocale(), base, count, params)
}

export function currentTranslator(): Translator {
  return translatorFor(getLocale())
}
