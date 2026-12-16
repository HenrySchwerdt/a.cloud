import { describe, expect, test } from 'vitest'
import { formatterFor } from '@/i18n/format'
import { translatorFor } from '@/i18n'
import type { Person, ShareView } from '@/types/api'
import { accessSummary } from './accessSummary'

const owner: Person = { id: 1, username: 'anna', displayName: 'Anna Weber' }
const ben: Person = { id: 2, username: 'ben', displayName: 'Ben Keller' }
const clara: Person = { id: 3, username: 'clara', displayName: 'Clara Hoffmann' }
const david: Person = { id: 4, username: 'david', displayName: 'David Schmitt' }

function user(id: number, person: Person, role: ShareView['role']): ShareView {
  return { id, nodeId: 9, grantee: { kind: 'user', person }, role, expiresAt: null }
}

describe('accessSummary', () => {
  const t = translatorFor('de')
  const format = formatterFor('de')

  test('a private file says so', () => {
    expect(accessSummary(owner, true, [], t, format)).toBe('Nur du hast Zugriff')
    expect(accessSummary(owner, false, [], t, format)).toBe('Nur Anna hat Zugriff')
  })

  test('people are named and the rights follow', () => {
    expect(accessSummary(owner, true, [user(1, ben, 'viewer')], t, format)).toBe('Geteilt mit Ben (nur Ansicht)')
    expect(accessSummary(owner, true, [user(1, ben, 'viewer'), user(2, clara, 'editor')], t, format)).toBe('Geteilt mit Ben und Clara (einige dürfen bearbeiten)')
  })

  test('more than two people are counted', () => {
    const shares = [user(1, ben, 'editor'), user(2, clara, 'editor'), user(3, david, 'editor')]
    expect(accessSummary(owner, true, shares, t, format)).toBe('Geteilt mit Ben, Clara und 1 weitere Person (alle dürfen bearbeiten)')
  })

  test('a link is added to the sentence', () => {
    const link: ShareView = { id: 8, nodeId: 9, grantee: { kind: 'link', url: 'x', hasPassword: false }, role: 'viewer', expiresAt: null }
    expect(accessSummary(owner, true, [link], t, format)).toBe('Jeder mit dem Link kann ansehen')
    expect(accessSummary(owner, true, [user(1, ben, 'viewer'), link], t, format)).toBe('Geteilt mit Ben (nur Ansicht) · Jeder mit dem Link kann ansehen')
  })
})
