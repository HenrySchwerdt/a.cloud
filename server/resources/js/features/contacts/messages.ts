import { deContacts } from '@/i18n/de/contacts'
import { enContacts } from '@/i18n/en/contacts'
import { interpolate, useLocale, type Locale } from '@/i18n'

type Params = Record<string, string | number>
export type ContactsKey = keyof typeof enContacts
type PluralBase = { [K in ContactsKey]: K extends `${infer Base}.other` ? Base : never }[ContactsKey]

export type ContactsTranslator = {
  (key: ContactsKey, params?: Params): string
  plural: (base: PluralBase, count: number, params?: Params) => string
  locale: Locale
}

const catalogues: Record<Locale, Record<ContactsKey, string>> = { en: enContacts, de: deContacts }

function plain(table: Record<string, string>, key: string): string {
  return table[key] ?? key
}

export function contactsTranslator(locale: Locale): ContactsTranslator {
  const table: Record<string, string> = catalogues[locale]
  const translate = (key: ContactsKey, params?: Params) => interpolate(plain(table, key), params, locale)
  const plural = (base: PluralBase, count: number, params?: Params) => {
    const category = new Intl.PluralRules(locale).select(count) === 'one' ? 'one' : 'other'
    return interpolate(plain(table, `${base}.${category}`), { n: count, ...params }, locale)
  }
  return Object.assign(translate, { plural, locale })
}

export function useContactsT(): ContactsTranslator {
  return contactsTranslator(useLocale())
}
