import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { translatorFor } from '@/i18n'
import { reasonText, whenPhrase } from './reason'
import type { Suggestion } from './types'

const NOW = new Date(2026, 11, 15, 12, 0, 0)
const today = Math.floor(new Date(2026, 11, 15, 9, 30).getTime() / 1000)
const earlier = Math.floor(new Date(2026, 11, 3, 9, 30).getTime() / 1000)

function suggestion(reason: Suggestion['reason'], at: number): Suggestion {
  return { entry: entryOf(), reason, at, by: { id: 2, username: 'ben', displayName: 'Ben Keller' } }
}

describe('reason text', () => {
  const de = translatorFor('de')
  const en = translatorFor('en')

  test('today reads as a word, other days as a date', () => {
    expect(whenPhrase(today, de, 'de', NOW)).toBe('heute')
    expect(whenPhrase(earlier, de, 'de', NOW)).toBe('am 3. Dez.')
    expect(whenPhrase(today, en, 'en', NOW)).toBe('today')
  })

  test('each reason names the person where it matters', () => {
    expect(reasonText(suggestion('modified_by_me', today), de, 'de', NOW)).toBe('Du hast diese Datei heute bearbeitet')
    expect(reasonText(suggestion('shared_with_me', earlier), de, 'de', NOW)).toBe('Ben Keller hat dir diese Datei am 3. Dez. freigegeben')
    expect(reasonText(suggestion('modified_by_other', today), en, 'en', NOW)).toBe('Ben Keller edited this today')
  })
})
