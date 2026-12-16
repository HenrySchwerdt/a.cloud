import type { MessageKey, Translator } from '@/i18n'
import { formatModified } from '@/i18n/format'
import type { Locale } from '@/i18n/detect'
import type { Suggestion } from './types'

const REASON_KEYS: Record<Suggestion['reason'], MessageKey> = {
  modified_by_me: 'files.home.reason.modified_by_me',
  modified_by_other: 'files.home.reason.modified_by_other',
  created_by_me: 'files.home.reason.created_by_me',
  shared_with_me: 'files.home.reason.shared_with_me',
  opened_by_me: 'files.home.reason.opened_by_me',
}

export function whenPhrase(at: number, t: Translator, locale: Locale, now: Date): string {
  const label = formatModified(at, locale, now)
  const sameDay = new Date(at * 1000).toDateString() === now.toDateString()
  return sameDay ? t('files.home.when.today') : t('files.home.when.on', { date: label })
}

export function reasonText(suggestion: Suggestion, t: Translator, locale: Locale, now: Date): string {
  return t(REASON_KEYS[suggestion.reason], {
    name: suggestion.by?.displayName ?? '',
    when: whenPhrase(suggestion.at, t, locale, now),
  })
}
