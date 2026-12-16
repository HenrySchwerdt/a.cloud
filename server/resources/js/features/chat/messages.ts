import { deChat } from '@/i18n/de/chat'
import { enChat } from '@/i18n/en/chat'
import { interpolate, useLocale, type Locale } from '@/i18n'

type Params = Record<string, string | number>
export type ChatKey = keyof typeof enChat
type PluralBase = { [K in ChatKey]: K extends `${infer Base}.other` ? Base : never }[ChatKey]

export type ChatTranslator = {
  (key: ChatKey, params?: Params): string
  plural: (base: PluralBase, count: number, params?: Params) => string
  locale: Locale
}

const catalogues: Record<Locale, Record<ChatKey, string>> = { en: enChat, de: deChat }

export function chatTranslator(locale: Locale): ChatTranslator {
  const table: Record<string, string> = catalogues[locale]
  const translate = (key: ChatKey, params?: Params) => interpolate(table[key] ?? key, params, locale)
  const plural = (base: PluralBase, count: number, params?: Params) => {
    const category = new Intl.PluralRules(locale).select(count) === 'one' ? 'one' : 'other'
    return interpolate(table[`${base}.${category}`] ?? base, { n: count, ...params }, locale)
  }
  return Object.assign(translate, { plural, locale })
}

export function useChatT(): ChatTranslator {
  return chatTranslator(useLocale())
}
